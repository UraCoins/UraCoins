from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File, Form, BackgroundTasks
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import hashlib
import secrets
import jwt
import bcrypt
import random
import string
import calendar

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Config
JWT_SECRET = os.environ.get('JWT_SECRET', 'aldia-secret-key-change-in-production')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24 * 7  # 7 days

# Nequi Configuration
NEQUI_NUMBER = "3013375420"
NEQUI_HOLDER = "AlDía Rifas"

# Referral Configuration
REFERRALS_FOR_FREE_TICKET = 20
MONTHLY_REFERRAL_PRIZE = 1000000  # $1,000,000 COP

# Create the main app
app = FastAPI(title="AlDía - Rifas Digitales")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============ MODELS ============

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    phone: str
    first_name: str
    last_name: str
    document_number: str
    birth_date: str  # YYYY-MM-DD format
    referred_by: Optional[str] = None  # Referral code of who referred this user

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    phone: str
    first_name: str
    last_name: str
    document_number: str
    is_verified: bool
    is_admin: bool
    created_at: str

class VerifyPhoneRequest(BaseModel):
    code: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class RaffleResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    description: str
    prize_amount: int
    total_tickets: int
    sold_tickets: int
    ticket_price: int
    progress_percentage: float
    status: str  # active, countdown, completed
    countdown_end: Optional[str] = None
    winner_ticket: Optional[str] = None
    winner_user_id: Optional[str] = None
    created_at: str

class PackageOption(BaseModel):
    tickets: int
    bonus_tickets: int
    total_tickets: int
    price: int
    label: str

class PurchaseRequest(BaseModel):
    raffle_id: str
    package_tickets: int  # 3, 5, 10, 20, 50

class PurchaseResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    raffle_id: str
    user_id: str
    tickets_purchased: int
    bonus_tickets: int
    total_tickets: int
    amount_paid: int
    ticket_numbers: List[str]
    status: str
    created_at: str

class TicketResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    raffle_id: str
    number: str
    user_id: str
    purchase_id: str
    is_winner: bool
    created_at: str

class RankingEntry(BaseModel):
    user_id: str
    user_name: str
    tickets_count: int
    position: int

class ClaimPrizeRequest(BaseModel):
    raffle_id: str
    first_name: str
    last_name: str
    document_number: str
    phone: str
    email: EmailStr

class ClaimResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    raffle_id: str
    user_id: str
    status: str  # pending_verification, pending_video, pending_approval, approved, rejected
    created_at: str

class RNGLogResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    raffle_id: str
    winning_number: str
    seed_hash: str
    algorithm: str
    timestamp: str

class CreateRaffleRequest(BaseModel):
    name: str
    description: str
    prize_amount: int = 1000000
    total_tickets: int = 1000
    ticket_price: int = 2000

class ReferralResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    referral_code: str
    referral_link: str
    total_referrals: int
    monthly_referrals: int
    free_tickets_earned: int
    pending_tickets: int  # referrals % 20

class ReferralRankingEntry(BaseModel):
    user_id: str
    user_name: str
    monthly_referrals: int
    position: int

class PaymentInfoResponse(BaseModel):
    nequi_number: str
    nequi_holder: str
    amount: int
    reference: str

class SubmitPaymentProofRequest(BaseModel):
    purchase_id: str
    proof_description: str  # In real app, this would be file upload

class PurchaseWithProofResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    raffle_id: str
    user_id: str
    tickets_purchased: int
    bonus_tickets: int
    total_tickets: int
    amount_paid: int
    status: str  # pending_payment, pending_approval, approved, rejected
    payment_proof: Optional[str] = None
    created_at: str

# ============ HELPER FUNCTIONS ============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

def create_token(user_id: str, is_admin: bool = False) -> str:
    payload = {
        "sub": user_id,
        "is_admin": is_admin,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Token inválido")
        
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Usuario no encontrado")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")

async def get_admin_user(user = Depends(get_current_user)):
    if not user.get("is_admin"):
        raise HTTPException(status_code=403, detail="Acceso denegado: se requiere rol de administrador")
    return user

def generate_verification_code() -> str:
    return str(random.randint(100000, 999999))

def generate_referral_code() -> str:
    """Generate a unique referral code like ALDIA-ABC123"""
    chars = string.ascii_uppercase + string.digits
    code = ''.join(random.choices(chars, k=6))
    return f"ALDIA-{code}"

def get_current_month_start() -> datetime:
    """Get the first day of the current month"""
    now = datetime.now(timezone.utc)
    return datetime(now.year, now.month, 1, tzinfo=timezone.utc)

# ============ RNG (Random Number Generator) ============

class SecureRNG:
    """RNG auditable para sorteos"""
    
    @staticmethod
    def generate_seed() -> str:
        """Genera una semilla segura"""
        return secrets.token_hex(32)
    
    @staticmethod
    def generate_winning_number(total_tickets: int, sold_numbers: List[str], seed: str) -> tuple:
        """
        Genera un número ganador de forma auditable
        Returns: (winning_number, seed_hash, algorithm_description)
        """
        # Hash de la semilla para auditoría
        seed_hash = hashlib.sha256(seed.encode()).hexdigest()
        
        # Usar la semilla para generar un índice determinístico
        random.seed(seed)
        
        # Seleccionar de los números vendidos
        if not sold_numbers:
            raise ValueError("No hay tickets vendidos")
        
        winning_index = random.randint(0, len(sold_numbers) - 1)
        winning_number = sold_numbers[winning_index]
        
        algorithm = f"SHA256-SEED-RANDOM: seed_hash={seed_hash[:16]}..., tickets_pool={len(sold_numbers)}"
        
        return winning_number, seed_hash, algorithm

def generate_ticket_numbers(count: int, existing_numbers: set, total_tickets: int) -> List[str]:
    """
    Genera números de tickets únicos con rotación del primer dígito
    """
    numbers = []
    max_number = total_tickets
    digits = len(str(max_number))
    
    # Diferentes primeros dígitos para variedad
    first_digits = list(range(1, 10))
    random.shuffle(first_digits)
    
    attempts = 0
    max_attempts = count * 100
    
    while len(numbers) < count and attempts < max_attempts:
        # Generar número con rotación de primer dígito
        first_digit = first_digits[len(numbers) % len(first_digits)]
        remaining_digits = digits - 1
        
        if remaining_digits > 0:
            max_remaining = min(10 ** remaining_digits - 1, max_number - first_digit * 10 ** remaining_digits)
            if max_remaining > 0:
                rest = random.randint(0, max_remaining)
                number = first_digit * 10 ** remaining_digits + rest
            else:
                number = random.randint(1, max_number)
        else:
            number = first_digit if first_digit <= max_number else random.randint(1, max_number)
        
        # Formatear con ceros a la izquierda
        formatted = str(number).zfill(digits)
        
        if formatted not in existing_numbers and formatted not in numbers:
            numbers.append(formatted)
        
        attempts += 1
    
    # Si no se generaron suficientes, completar con cualquier disponible
    while len(numbers) < count:
        number = random.randint(1, max_number)
        formatted = str(number).zfill(digits)
        if formatted not in existing_numbers and formatted not in numbers:
            numbers.append(formatted)
    
    return numbers

# ============ PACKAGE OPTIONS ============

PACKAGE_OPTIONS = [
    PackageOption(tickets=3, bonus_tickets=0, total_tickets=3, price=6000, label="3 tickets"),
    PackageOption(tickets=5, bonus_tickets=0, total_tickets=5, price=10000, label="5 tickets"),
    PackageOption(tickets=10, bonus_tickets=2, total_tickets=12, price=18000, label="10 + 2 GRATIS"),
    PackageOption(tickets=20, bonus_tickets=4, total_tickets=24, price=36000, label="20 + 4 GRATIS"),
    PackageOption(tickets=50, bonus_tickets=7, total_tickets=57, price=85000, label="50 + 7 GRATIS"),
]

def get_package_by_tickets(tickets: int) -> Optional[PackageOption]:
    for pkg in PACKAGE_OPTIONS:
        if pkg.tickets == tickets:
            return pkg
    return None

# ============ AUTH ENDPOINTS ============

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if email exists
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Este correo ya está registrado")
    
    # Check if phone exists
    existing_phone = await db.users.find_one({"phone": user_data.phone})
    if existing_phone:
        raise HTTPException(status_code=400, detail="Este teléfono ya está registrado")
    
    # Validate age (16+)
    try:
        birth = datetime.strptime(user_data.birth_date, "%Y-%m-%d")
        age = (datetime.now() - birth).days // 365
        if age < 16:
            raise HTTPException(status_code=400, detail="Debes tener al menos 16 años para registrarte")
    except ValueError:
        raise HTTPException(status_code=400, detail="Formato de fecha inválido. Usa YYYY-MM-DD")
    
    user_id = str(uuid.uuid4())
    verification_code = generate_verification_code()
    referral_code = generate_referral_code()
    
    # Check if referral code is unique
    while await db.users.find_one({"referral_code": referral_code}):
        referral_code = generate_referral_code()
    
    # Process referral if provided
    referred_by_user_id = None
    if user_data.referred_by:
        referrer = await db.users.find_one({"referral_code": user_data.referred_by})
        if referrer:
            referred_by_user_id = referrer["id"]
    
    user_doc = {
        "id": user_id,
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "phone": user_data.phone,
        "first_name": user_data.first_name,
        "last_name": user_data.last_name,
        "document_number": user_data.document_number,
        "birth_date": user_data.birth_date,
        "is_verified": False,
        "is_admin": False,
        "referral_code": referral_code,
        "referred_by": referred_by_user_id,
        "total_referrals": 0,
        "free_tickets_earned": 0,
        "verification_code": verification_code,
        "verification_code_expires": (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat(),
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    # If referred, create referral record and update referrer
    if referred_by_user_id:
        referral_record = {
            "id": str(uuid.uuid4()),
            "referrer_id": referred_by_user_id,
            "referred_id": user_id,
            "month": get_current_month_start().isoformat(),
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.referrals.insert_one(referral_record)
        
        # Update referrer's total count
        await db.users.update_one(
            {"id": referred_by_user_id},
            {"$inc": {"total_referrals": 1}}
        )
        
        # Check if referrer earned a free ticket (every 20 referrals)
        referrer_doc = await db.users.find_one({"id": referred_by_user_id})
        if referrer_doc:
            total = referrer_doc.get("total_referrals", 0)
            earned = referrer_doc.get("free_tickets_earned", 0)
            if total >= (earned + 1) * REFERRALS_FOR_FREE_TICKET:
                await db.users.update_one(
                    {"id": referred_by_user_id},
                    {"$inc": {"free_tickets_earned": 1}}
                )
                # Create free ticket reward
                reward_doc = {
                    "id": str(uuid.uuid4()),
                    "user_id": referred_by_user_id,
                    "type": "referral_ticket",
                    "tickets": 1,
                    "claimed": False,
                    "created_at": datetime.now(timezone.utc).isoformat()
                }
                await db.rewards.insert_one(reward_doc)
                logger.info(f"[REWARD] Usuario {referred_by_user_id} ganó 1 ticket gratis por referidos!")
    
    # Log verification code (in production, send via SMS)
    logger.info(f"[SMS SIMULADO] Código de verificación para {user_data.phone}: {verification_code}")
    
    token = create_token(user_id)
    
    user_response = UserResponse(
        id=user_id,
        email=user_data.email,
        phone=user_data.phone,
        first_name=user_data.first_name,
        last_name=user_data.last_name,
        document_number=user_data.document_number,
        is_verified=False,
        is_admin=False,
        created_at=user_doc["created_at"]
    )
    
    return TokenResponse(access_token=token, user=user_response)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    
    if not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    
    token = create_token(user["id"], user.get("is_admin", False))
    
    user_response = UserResponse(
        id=user["id"],
        email=user["email"],
        phone=user["phone"],
        first_name=user["first_name"],
        last_name=user["last_name"],
        document_number=user["document_number"],
        is_verified=user.get("is_verified", False),
        is_admin=user.get("is_admin", False),
        created_at=user["created_at"]
    )
    
    return TokenResponse(access_token=token, user=user_response)

@api_router.post("/auth/verify-phone")
async def verify_phone(request: VerifyPhoneRequest, user = Depends(get_current_user)):
    stored_code = user.get("verification_code")
    expires = user.get("verification_code_expires")
    
    if not stored_code:
        raise HTTPException(status_code=400, detail="No hay código de verificación pendiente")
    
    if expires and datetime.fromisoformat(expires) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="El código ha expirado")
    
    if request.code != stored_code:
        raise HTTPException(status_code=400, detail="Código incorrecto")
    
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"is_verified": True}, "$unset": {"verification_code": "", "verification_code_expires": ""}}
    )
    
    return {"message": "Teléfono verificado exitosamente"}

@api_router.post("/auth/resend-code")
async def resend_verification_code(user = Depends(get_current_user)):
    new_code = generate_verification_code()
    
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {
            "verification_code": new_code,
            "verification_code_expires": (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
        }}
    )
    
    logger.info(f"[SMS SIMULADO] Nuevo código para {user['phone']}: {new_code}")
    
    return {"message": "Código reenviado", "debug_code": new_code}  # Remove debug_code in production

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user = Depends(get_current_user)):
    return UserResponse(
        id=user["id"],
        email=user["email"],
        phone=user["phone"],
        first_name=user["first_name"],
        last_name=user["last_name"],
        document_number=user["document_number"],
        is_verified=user.get("is_verified", False),
        is_admin=user.get("is_admin", False),
        created_at=user["created_at"]
    )

# ============ RAFFLE ENDPOINTS ============

@api_router.get("/raffles/active", response_model=Optional[RaffleResponse])
async def get_active_raffle():
    raffle = await db.raffles.find_one(
        {"status": {"$in": ["active", "countdown"]}},
        {"_id": 0},
        sort=[("created_at", -1)]
    )
    
    if not raffle:
        return None
    
    progress = (raffle["sold_tickets"] / raffle["total_tickets"]) * 100 if raffle["total_tickets"] > 0 else 0
    
    return RaffleResponse(
        id=raffle["id"],
        name=raffle["name"],
        description=raffle["description"],
        prize_amount=raffle["prize_amount"],
        total_tickets=raffle["total_tickets"],
        sold_tickets=raffle["sold_tickets"],
        ticket_price=raffle["ticket_price"],
        progress_percentage=round(progress, 2),
        status=raffle["status"],
        countdown_end=raffle.get("countdown_end"),
        winner_ticket=raffle.get("winner_ticket"),
        winner_user_id=raffle.get("winner_user_id"),
        created_at=raffle["created_at"]
    )

@api_router.get("/raffles/history", response_model=List[RaffleResponse])
async def get_raffle_history():
    raffles = await db.raffles.find(
        {"status": "completed"},
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    
    result = []
    for raffle in raffles:
        progress = (raffle["sold_tickets"] / raffle["total_tickets"]) * 100 if raffle["total_tickets"] > 0 else 0
        result.append(RaffleResponse(
            id=raffle["id"],
            name=raffle["name"],
            description=raffle["description"],
            prize_amount=raffle["prize_amount"],
            total_tickets=raffle["total_tickets"],
            sold_tickets=raffle["sold_tickets"],
            ticket_price=raffle["ticket_price"],
            progress_percentage=round(progress, 2),
            status=raffle["status"],
            countdown_end=raffle.get("countdown_end"),
            winner_ticket=raffle.get("winner_ticket"),
            winner_user_id=raffle.get("winner_user_id"),
            created_at=raffle["created_at"]
        ))
    
    return result

@api_router.get("/raffles/{raffle_id}", response_model=RaffleResponse)
async def get_raffle(raffle_id: str):
    raffle = await db.raffles.find_one({"id": raffle_id}, {"_id": 0})
    if not raffle:
        raise HTTPException(status_code=404, detail="Sorteo no encontrado")
    
    progress = (raffle["sold_tickets"] / raffle["total_tickets"]) * 100 if raffle["total_tickets"] > 0 else 0
    
    return RaffleResponse(
        id=raffle["id"],
        name=raffle["name"],
        description=raffle["description"],
        prize_amount=raffle["prize_amount"],
        total_tickets=raffle["total_tickets"],
        sold_tickets=raffle["sold_tickets"],
        ticket_price=raffle["ticket_price"],
        progress_percentage=round(progress, 2),
        status=raffle["status"],
        countdown_end=raffle.get("countdown_end"),
        winner_ticket=raffle.get("winner_ticket"),
        winner_user_id=raffle.get("winner_user_id"),
        created_at=raffle["created_at"]
    )

@api_router.get("/packages", response_model=List[PackageOption])
async def get_packages():
    return PACKAGE_OPTIONS

# ============ TICKET PURCHASE ============

@api_router.post("/tickets/buy", response_model=PurchaseResponse)
async def buy_tickets(request: PurchaseRequest, user = Depends(get_current_user)):
    # Get package
    package = get_package_by_tickets(request.package_tickets)
    if not package:
        raise HTTPException(status_code=400, detail="Paquete inválido")
    
    # Get raffle
    raffle = await db.raffles.find_one({"id": request.raffle_id, "status": "active"}, {"_id": 0})
    if not raffle:
        raise HTTPException(status_code=400, detail="Sorteo no disponible o ya finalizado")
    
    # Check available tickets
    available = raffle["total_tickets"] - raffle["sold_tickets"]
    if available < package.total_tickets:
        raise HTTPException(status_code=400, detail=f"Solo quedan {available} tickets disponibles")
    
    # Get existing ticket numbers
    existing_tickets = await db.tickets.find(
        {"raffle_id": request.raffle_id},
        {"number": 1, "_id": 0}
    ).to_list(10000)
    existing_numbers = set(t["number"] for t in existing_tickets)
    
    # Generate new ticket numbers
    new_numbers = generate_ticket_numbers(package.total_tickets, existing_numbers, raffle["total_tickets"])
    
    # Create purchase
    purchase_id = str(uuid.uuid4())
    purchase_doc = {
        "id": purchase_id,
        "raffle_id": request.raffle_id,
        "user_id": user["id"],
        "tickets_purchased": package.tickets,
        "bonus_tickets": package.bonus_tickets,
        "total_tickets": package.total_tickets,
        "amount_paid": package.price,
        "ticket_numbers": new_numbers,
        "status": "completed",  # Simulated payment always succeeds
        "payment_method": "simulated",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.purchases.insert_one(purchase_doc)
    
    # Create tickets
    ticket_docs = []
    for number in new_numbers:
        ticket_docs.append({
            "id": str(uuid.uuid4()),
            "raffle_id": request.raffle_id,
            "number": number,
            "user_id": user["id"],
            "purchase_id": purchase_id,
            "is_winner": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        })
    
    await db.tickets.insert_many(ticket_docs)
    
    # Update raffle sold count
    new_sold = raffle["sold_tickets"] + package.total_tickets
    update_data = {"sold_tickets": new_sold}
    
    # Check progress milestones
    progress = (new_sold / raffle["total_tickets"]) * 100
    
    if progress >= 100:
        # Start 10-minute countdown
        countdown_end = datetime.now(timezone.utc) + timedelta(minutes=10)
        update_data["status"] = "countdown"
        update_data["countdown_end"] = countdown_end.isoformat()
        logger.info(f"Sorteo {raffle['id']} llegó al 100%! Countdown iniciado.")
    
    await db.raffles.update_one({"id": request.raffle_id}, {"$set": update_data})
    
    # Log notification events (would be sent via email/SMS in production)
    logger.info(f"[NOTIFICACION] Compra confirmada para {user['email']}: {package.total_tickets} tickets")
    
    return PurchaseResponse(
        id=purchase_id,
        raffle_id=request.raffle_id,
        user_id=user["id"],
        tickets_purchased=package.tickets,
        bonus_tickets=package.bonus_tickets,
        total_tickets=package.total_tickets,
        amount_paid=package.price,
        ticket_numbers=new_numbers,
        status="completed",
        created_at=purchase_doc["created_at"]
    )

@api_router.get("/tickets/my-tickets", response_model=List[TicketResponse])
async def get_my_tickets(raffle_id: Optional[str] = None, user = Depends(get_current_user)):
    query = {"user_id": user["id"]}
    if raffle_id:
        query["raffle_id"] = raffle_id
    
    tickets = await db.tickets.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    
    return [TicketResponse(**t) for t in tickets]

@api_router.get("/tickets/my-purchases", response_model=List[PurchaseResponse])
async def get_my_purchases(user = Depends(get_current_user)):
    purchases = await db.purchases.find(
        {"user_id": user["id"]},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return [PurchaseResponse(**p) for p in purchases]

# ============ RANKING ============

@api_router.get("/ranking/{raffle_id}", response_model=List[RankingEntry])
async def get_ranking(raffle_id: str):
    # Aggregate tickets by user
    pipeline = [
        {"$match": {"raffle_id": raffle_id}},
        {"$group": {"_id": "$user_id", "tickets_count": {"$sum": 1}}},
        {"$sort": {"tickets_count": -1}},
        {"$limit": 10}
    ]
    
    results = await db.tickets.aggregate(pipeline).to_list(10)
    
    ranking = []
    for idx, entry in enumerate(results):
        user = await db.users.find_one({"id": entry["_id"]}, {"_id": 0, "first_name": 1, "last_name": 1})
        user_name = f"{user['first_name']} {user['last_name'][0]}." if user else "Usuario"
        
        ranking.append(RankingEntry(
            user_id=entry["_id"],
            user_name=user_name,
            tickets_count=entry["tickets_count"],
            position=idx + 1
        ))
    
    return ranking

# ============ PRIZE CLAIM ============

@api_router.post("/claims/submit", response_model=ClaimResponse)
async def submit_claim(request: ClaimPrizeRequest, user = Depends(get_current_user)):
    # Verify user is the winner
    raffle = await db.raffles.find_one({"id": request.raffle_id, "status": "completed"}, {"_id": 0})
    if not raffle:
        raise HTTPException(status_code=400, detail="Sorteo no encontrado o no finalizado")
    
    if raffle.get("winner_user_id") != user["id"]:
        raise HTTPException(status_code=403, detail="No eres el ganador de este sorteo")
    
    # Check if already claimed
    existing_claim = await db.claims.find_one({"raffle_id": request.raffle_id, "user_id": user["id"]})
    if existing_claim:
        raise HTTPException(status_code=400, detail="Ya has iniciado el proceso de reclamo")
    
    claim_id = str(uuid.uuid4())
    verification_code = generate_verification_code()
    
    claim_doc = {
        "id": claim_id,
        "raffle_id": request.raffle_id,
        "user_id": user["id"],
        "first_name": request.first_name,
        "last_name": request.last_name,
        "document_number": request.document_number,
        "phone": request.phone,
        "email": request.email,
        "verification_code": verification_code,
        "status": "pending_verification",
        "document_photo_url": None,
        "video_url": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.claims.insert_one(claim_doc)
    
    logger.info(f"[SMS SIMULADO] Código de verificación de premio para {request.phone}: {verification_code}")
    
    return ClaimResponse(
        id=claim_id,
        raffle_id=request.raffle_id,
        user_id=user["id"],
        status="pending_verification",
        created_at=claim_doc["created_at"]
    )

@api_router.post("/claims/{claim_id}/verify")
async def verify_claim_code(claim_id: str, request: VerifyPhoneRequest, user = Depends(get_current_user)):
    claim = await db.claims.find_one({"id": claim_id, "user_id": user["id"]}, {"_id": 0})
    if not claim:
        raise HTTPException(status_code=404, detail="Reclamo no encontrado")
    
    if claim["verification_code"] != request.code:
        raise HTTPException(status_code=400, detail="Código incorrecto")
    
    await db.claims.update_one(
        {"id": claim_id},
        {"$set": {"status": "pending_document"}}
    )
    
    return {"message": "Código verificado", "next_step": "upload_document"}

@api_router.post("/claims/{claim_id}/upload-document")
async def upload_document(claim_id: str, user = Depends(get_current_user)):
    claim = await db.claims.find_one({"id": claim_id, "user_id": user["id"]}, {"_id": 0})
    if not claim:
        raise HTTPException(status_code=404, detail="Reclamo no encontrado")
    
    # Simulate document upload (in production, handle file upload)
    await db.claims.update_one(
        {"id": claim_id},
        {"$set": {"status": "pending_video", "document_photo_url": "simulated_document_url"}}
    )
    
    return {"message": "Documento recibido", "next_step": "upload_video"}

@api_router.post("/claims/{claim_id}/upload-video")
async def upload_video(claim_id: str, user = Depends(get_current_user)):
    claim = await db.claims.find_one({"id": claim_id, "user_id": user["id"]}, {"_id": 0})
    if not claim:
        raise HTTPException(status_code=404, detail="Reclamo no encontrado")
    
    # Simulate video upload
    await db.claims.update_one(
        {"id": claim_id},
        {"$set": {"status": "pending_approval", "video_url": "simulated_video_url"}}
    )
    
    return {"message": "Video recibido. Tu solicitud será revisada y recibirás tu premio en un plazo máximo de 30 minutos."}

@api_router.get("/claims/my-claims", response_model=List[ClaimResponse])
async def get_my_claims(user = Depends(get_current_user)):
    claims = await db.claims.find({"user_id": user["id"]}, {"_id": 0}).to_list(100)
    return [ClaimResponse(
        id=c["id"],
        raffle_id=c["raffle_id"],
        user_id=c["user_id"],
        status=c["status"],
        created_at=c["created_at"]
    ) for c in claims]

# ============ ADMIN ENDPOINTS ============

@api_router.post("/admin/raffles", response_model=RaffleResponse)
async def create_raffle(request: CreateRaffleRequest, admin = Depends(get_admin_user)):
    raffle_id = str(uuid.uuid4())
    raffle_doc = {
        "id": raffle_id,
        "name": request.name,
        "description": request.description,
        "prize_amount": request.prize_amount,
        "total_tickets": request.total_tickets,
        "sold_tickets": 0,
        "ticket_price": request.ticket_price,
        "status": "active",
        "countdown_end": None,
        "winner_ticket": None,
        "winner_user_id": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.raffles.insert_one(raffle_doc)
    
    return RaffleResponse(
        id=raffle_id,
        name=request.name,
        description=request.description,
        prize_amount=request.prize_amount,
        total_tickets=request.total_tickets,
        sold_tickets=0,
        ticket_price=request.ticket_price,
        progress_percentage=0,
        status="active",
        created_at=raffle_doc["created_at"]
    )

@api_router.post("/admin/raffles/{raffle_id}/execute-draw")
async def execute_draw(raffle_id: str, admin = Depends(get_admin_user)):
    raffle = await db.raffles.find_one({"id": raffle_id}, {"_id": 0})
    if not raffle:
        raise HTTPException(status_code=404, detail="Sorteo no encontrado")
    
    if raffle["status"] == "completed":
        raise HTTPException(status_code=400, detail="El sorteo ya fue ejecutado")
    
    # Get all sold ticket numbers
    tickets = await db.tickets.find({"raffle_id": raffle_id}, {"number": 1, "user_id": 1, "_id": 0}).to_list(10000)
    if not tickets:
        raise HTTPException(status_code=400, detail="No hay tickets vendidos")
    
    sold_numbers = [t["number"] for t in tickets]
    
    # Execute RNG
    seed = SecureRNG.generate_seed()
    winning_number, seed_hash, algorithm = SecureRNG.generate_winning_number(
        raffle["total_tickets"], sold_numbers, seed
    )
    
    # Find winner
    winner_ticket = next((t for t in tickets if t["number"] == winning_number), None)
    if not winner_ticket:
        raise HTTPException(status_code=500, detail="Error interno al determinar ganador")
    
    # Log RNG result
    rng_log_id = str(uuid.uuid4())
    rng_log = {
        "id": rng_log_id,
        "raffle_id": raffle_id,
        "winning_number": winning_number,
        "seed_hash": seed_hash,
        "algorithm": algorithm,
        "total_tickets_in_pool": len(sold_numbers),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.rng_logs.insert_one(rng_log)
    
    # Update raffle
    await db.raffles.update_one(
        {"id": raffle_id},
        {"$set": {
            "status": "completed",
            "winner_ticket": winning_number,
            "winner_user_id": winner_ticket["user_id"]
        }}
    )
    
    # Mark winning ticket
    await db.tickets.update_one(
        {"raffle_id": raffle_id, "number": winning_number},
        {"$set": {"is_winner": True}}
    )
    
    # Get winner info
    winner_user = await db.users.find_one({"id": winner_ticket["user_id"]}, {"_id": 0})
    
    logger.info(f"[SORTEO EJECUTADO] Ganador: {winner_user['email']} con número {winning_number}")
    
    return {
        "message": "Sorteo ejecutado exitosamente",
        "winning_number": winning_number,
        "winner_user_id": winner_ticket["user_id"],
        "rng_log_id": rng_log_id
    }

@api_router.get("/admin/rng-logs/{raffle_id}", response_model=List[RNGLogResponse])
async def get_rng_logs(raffle_id: str, admin = Depends(get_admin_user)):
    logs = await db.rng_logs.find({"raffle_id": raffle_id}, {"_id": 0}).to_list(100)
    return [RNGLogResponse(
        id=l["id"],
        raffle_id=l["raffle_id"],
        winning_number=l["winning_number"],
        seed_hash=l["seed_hash"],
        algorithm=l["algorithm"],
        timestamp=l["timestamp"]
    ) for l in logs]

@api_router.get("/admin/claims", response_model=List[dict])
async def get_all_claims(admin = Depends(get_admin_user)):
    claims = await db.claims.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return claims

@api_router.post("/admin/claims/{claim_id}/approve")
async def approve_claim(claim_id: str, admin = Depends(get_admin_user)):
    result = await db.claims.update_one(
        {"id": claim_id},
        {"$set": {"status": "approved", "approved_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Reclamo no encontrado")
    return {"message": "Reclamo aprobado"}

@api_router.post("/admin/claims/{claim_id}/reject")
async def reject_claim(claim_id: str, admin = Depends(get_admin_user)):
    result = await db.claims.update_one(
        {"id": claim_id},
        {"$set": {"status": "rejected", "rejected_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Reclamo no encontrado")
    return {"message": "Reclamo rechazado"}

@api_router.get("/admin/dashboard")
async def get_dashboard(admin = Depends(get_admin_user)):
    # Get stats
    total_users = await db.users.count_documents({})
    total_raffles = await db.raffles.count_documents({})
    active_raffle = await db.raffles.find_one({"status": {"$in": ["active", "countdown"]}}, {"_id": 0})
    completed_raffles = await db.raffles.count_documents({"status": "completed"})
    pending_claims = await db.claims.count_documents({"status": "pending_approval"})
    
    # Total revenue
    pipeline = [{"$group": {"_id": None, "total": {"$sum": "$amount_paid"}}}]
    revenue_result = await db.purchases.aggregate(pipeline).to_list(1)
    total_revenue = revenue_result[0]["total"] if revenue_result else 0
    
    return {
        "total_users": total_users,
        "total_raffles": total_raffles,
        "completed_raffles": completed_raffles,
        "active_raffle": active_raffle,
        "pending_claims": pending_claims,
        "total_revenue": total_revenue
    }

@api_router.get("/admin/raffles", response_model=List[RaffleResponse])
async def get_all_raffles(admin = Depends(get_admin_user)):
    raffles = await db.raffles.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)
    result = []
    for raffle in raffles:
        progress = (raffle["sold_tickets"] / raffle["total_tickets"]) * 100 if raffle["total_tickets"] > 0 else 0
        result.append(RaffleResponse(
            id=raffle["id"],
            name=raffle["name"],
            description=raffle["description"],
            prize_amount=raffle["prize_amount"],
            total_tickets=raffle["total_tickets"],
            sold_tickets=raffle["sold_tickets"],
            ticket_price=raffle["ticket_price"],
            progress_percentage=round(progress, 2),
            status=raffle["status"],
            countdown_end=raffle.get("countdown_end"),
            winner_ticket=raffle.get("winner_ticket"),
            winner_user_id=raffle.get("winner_user_id"),
            created_at=raffle["created_at"]
        ))
    return result

# ============ SEED ADMIN USER ============

@api_router.post("/setup/create-admin")
async def create_admin_user():
    """Create initial admin user - should be disabled in production"""
    existing = await db.users.find_one({"email": "admin@aldia.co"})
    if existing:
        return {"message": "Admin ya existe", "email": "admin@aldia.co"}
    
    admin_id = str(uuid.uuid4())
    admin_doc = {
        "id": admin_id,
        "email": "admin@aldia.co",
        "password": hash_password("Admin123!"),
        "phone": "+573001234567",
        "first_name": "Admin",
        "last_name": "AlDía",
        "document_number": "0000000000",
        "birth_date": "1990-01-01",
        "is_verified": True,
        "is_admin": True,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(admin_doc)
    
    return {"message": "Admin creado", "email": "admin@aldia.co", "password": "Admin123!"}

@api_router.post("/setup/create-sample-raffle")
async def create_sample_raffle():
    """Create a sample raffle for testing"""
    existing = await db.raffles.find_one({"status": "active"})
    if existing:
        return {"message": "Ya existe un sorteo activo", "raffle_id": existing["id"]}
    
    raffle_id = str(uuid.uuid4())
    raffle_doc = {
        "id": raffle_id,
        "name": "Sorteo AlDía #1",
        "description": "¡Participa y gana $1.000.000 COP! Sorteo automático cuando se vendan todos los tickets.",
        "prize_amount": 1000000,
        "total_tickets": 100,  # Small for testing
        "sold_tickets": 0,
        "ticket_price": 2000,
        "status": "active",
        "countdown_end": None,
        "winner_ticket": None,
        "winner_user_id": None,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.raffles.insert_one(raffle_doc)
    
    return {"message": "Sorteo creado", "raffle_id": raffle_id}

# ============ HEALTH CHECK ============

@api_router.get("/")
async def root():
    return {"message": "AlDía API v1.0", "status": "running"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# ============ REFERRAL SYSTEM ============

@api_router.get("/referrals/my-info", response_model=ReferralResponse)
async def get_my_referral_info(user = Depends(get_current_user)):
    """Get user's referral code and stats"""
    # Ensure user has referral code
    if not user.get("referral_code"):
        referral_code = generate_referral_code()
        while await db.users.find_one({"referral_code": referral_code}):
            referral_code = generate_referral_code()
        await db.users.update_one({"id": user["id"]}, {"$set": {"referral_code": referral_code}})
        user["referral_code"] = referral_code
    
    # Count monthly referrals
    month_start = get_current_month_start()
    monthly_count = await db.referrals.count_documents({
        "referrer_id": user["id"],
        "month": month_start.isoformat()
    })
    
    total_referrals = user.get("total_referrals", 0)
    free_tickets_earned = user.get("free_tickets_earned", 0)
    pending_for_next = total_referrals % REFERRALS_FOR_FREE_TICKET
    
    # Build referral link (will be updated when domain is set)
    base_url = os.environ.get("FRONTEND_URL", "https://rifaaldia.preview.emergentagent.com")
    referral_link = f"{base_url}/register?ref={user['referral_code']}"
    
    return ReferralResponse(
        referral_code=user["referral_code"],
        referral_link=referral_link,
        total_referrals=total_referrals,
        monthly_referrals=monthly_count,
        free_tickets_earned=free_tickets_earned,
        pending_tickets=pending_for_next
    )

@api_router.get("/referrals/ranking", response_model=List[ReferralRankingEntry])
async def get_referral_ranking():
    """Get top referrers for current month"""
    month_start = get_current_month_start()
    
    pipeline = [
        {"$match": {"month": month_start.isoformat()}},
        {"$group": {"_id": "$referrer_id", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 10}
    ]
    
    results = await db.referrals.aggregate(pipeline).to_list(10)
    
    ranking = []
    for idx, entry in enumerate(results):
        user = await db.users.find_one({"id": entry["_id"]}, {"_id": 0, "first_name": 1, "last_name": 1})
        user_name = f"{user['first_name']} {user['last_name'][0]}." if user else "Usuario"
        
        ranking.append(ReferralRankingEntry(
            user_id=entry["_id"],
            user_name=user_name,
            monthly_referrals=entry["count"],
            position=idx + 1
        ))
    
    return ranking

@api_router.get("/referrals/my-rewards")
async def get_my_rewards(user = Depends(get_current_user)):
    """Get user's pending rewards"""
    rewards = await db.rewards.find(
        {"user_id": user["id"], "claimed": False},
        {"_id": 0}
    ).to_list(100)
    
    return {"rewards": rewards}

@api_router.post("/referrals/claim-reward/{reward_id}")
async def claim_reward(reward_id: str, user = Depends(get_current_user)):
    """Claim a free ticket reward"""
    reward = await db.rewards.find_one({
        "id": reward_id,
        "user_id": user["id"],
        "claimed": False
    })
    
    if not reward:
        raise HTTPException(status_code=404, detail="Recompensa no encontrada o ya reclamada")
    
    # Get active raffle
    raffle = await db.raffles.find_one({"status": "active"}, {"_id": 0})
    if not raffle:
        raise HTTPException(status_code=400, detail="No hay sorteo activo para reclamar el ticket")
    
    # Get existing ticket numbers
    existing_tickets = await db.tickets.find(
        {"raffle_id": raffle["id"]},
        {"number": 1, "_id": 0}
    ).to_list(10000)
    existing_numbers = set(t["number"] for t in existing_tickets)
    
    # Generate ticket
    new_numbers = generate_ticket_numbers(reward["tickets"], existing_numbers, raffle["total_tickets"])
    
    # Create tickets
    for number in new_numbers:
        ticket_doc = {
            "id": str(uuid.uuid4()),
            "raffle_id": raffle["id"],
            "number": number,
            "user_id": user["id"],
            "purchase_id": f"reward_{reward_id}",
            "is_winner": False,
            "is_free": True,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.tickets.insert_one(ticket_doc)
    
    # Update raffle sold count
    await db.raffles.update_one(
        {"id": raffle["id"]},
        {"$inc": {"sold_tickets": reward["tickets"]}}
    )
    
    # Mark reward as claimed
    await db.rewards.update_one(
        {"id": reward_id},
        {"$set": {"claimed": True, "claimed_at": datetime.now(timezone.utc).isoformat()}}
    )
    
    return {"message": "¡Ticket gratis reclamado!", "ticket_numbers": new_numbers}

@api_router.get("/referrals/validate/{code}")
async def validate_referral_code(code: str):
    """Validate if a referral code exists"""
    user = await db.users.find_one({"referral_code": code}, {"_id": 0, "first_name": 1})
    if not user:
        raise HTTPException(status_code=404, detail="Código de referido no válido")
    return {"valid": True, "referrer_name": user["first_name"]}

# ============ NEQUI PAYMENT SYSTEM ============

@api_router.get("/payment/info/{purchase_id}", response_model=PaymentInfoResponse)
async def get_payment_info(purchase_id: str, user = Depends(get_current_user)):
    """Get Nequi payment info for a purchase"""
    purchase = await db.purchases.find_one({"id": purchase_id, "user_id": user["id"]}, {"_id": 0})
    if not purchase:
        raise HTTPException(status_code=404, detail="Compra no encontrada")
    
    return PaymentInfoResponse(
        nequi_number=NEQUI_NUMBER,
        nequi_holder=NEQUI_HOLDER,
        amount=purchase["amount_paid"],
        reference=purchase_id[:8].upper()
    )

@api_router.post("/payment/submit-proof")
async def submit_payment_proof(request: SubmitPaymentProofRequest, user = Depends(get_current_user)):
    """Submit payment proof for admin approval"""
    purchase = await db.purchases.find_one({
        "id": request.purchase_id,
        "user_id": user["id"],
        "status": "pending_payment"
    }, {"_id": 0})
    
    if not purchase:
        raise HTTPException(status_code=404, detail="Compra no encontrada o ya procesada")
    
    await db.purchases.update_one(
        {"id": request.purchase_id},
        {"$set": {
            "status": "pending_approval",
            "payment_proof": request.proof_description,
            "proof_submitted_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    logger.info(f"[PAGO] Comprobante recibido para compra {request.purchase_id}")
    
    return {"message": "Comprobante enviado. Tu compra será aprobada en minutos."}

@api_router.get("/admin/pending-payments")
async def get_pending_payments(admin = Depends(get_admin_user)):
    """Get all purchases pending payment approval"""
    purchases = await db.purchases.find(
        {"status": "pending_approval"},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    # Add user info
    for purchase in purchases:
        user = await db.users.find_one({"id": purchase["user_id"]}, {"_id": 0, "first_name": 1, "last_name": 1, "phone": 1})
        if user:
            purchase["user_name"] = f"{user['first_name']} {user['last_name']}"
            purchase["user_phone"] = user["phone"]
    
    return purchases

@api_router.post("/admin/approve-payment/{purchase_id}")
async def approve_payment(purchase_id: str, admin = Depends(get_admin_user)):
    """Approve a payment and assign tickets"""
    purchase = await db.purchases.find_one({"id": purchase_id, "status": "pending_approval"}, {"_id": 0})
    if not purchase:
        raise HTTPException(status_code=404, detail="Compra no encontrada o ya procesada")
    
    raffle = await db.raffles.find_one({"id": purchase["raffle_id"]}, {"_id": 0})
    if not raffle:
        raise HTTPException(status_code=400, detail="Sorteo no encontrado")
    
    # Get existing ticket numbers
    existing_tickets = await db.tickets.find(
        {"raffle_id": purchase["raffle_id"]},
        {"number": 1, "_id": 0}
    ).to_list(10000)
    existing_numbers = set(t["number"] for t in existing_tickets)
    
    # Generate new ticket numbers
    new_numbers = generate_ticket_numbers(purchase["total_tickets"], existing_numbers, raffle["total_tickets"])
    
    # Create tickets
    for number in new_numbers:
        ticket_doc = {
            "id": str(uuid.uuid4()),
            "raffle_id": purchase["raffle_id"],
            "number": number,
            "user_id": purchase["user_id"],
            "purchase_id": purchase_id,
            "is_winner": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.tickets.insert_one(ticket_doc)
    
    # Update purchase
    await db.purchases.update_one(
        {"id": purchase_id},
        {"$set": {
            "status": "completed",
            "ticket_numbers": new_numbers,
            "approved_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    
    # Update raffle sold count
    new_sold = raffle["sold_tickets"] + purchase["total_tickets"]
    update_data = {"sold_tickets": new_sold}
    
    progress = (new_sold / raffle["total_tickets"]) * 100
    if progress >= 100:
        countdown_end = datetime.now(timezone.utc) + timedelta(minutes=10)
        update_data["status"] = "countdown"
        update_data["countdown_end"] = countdown_end.isoformat()
    
    await db.raffles.update_one({"id": purchase["raffle_id"]}, {"$set": update_data})
    
    logger.info(f"[PAGO APROBADO] Compra {purchase_id}: {purchase['total_tickets']} tickets asignados")
    
    return {"message": "Pago aprobado", "ticket_numbers": new_numbers}

@api_router.post("/admin/reject-payment/{purchase_id}")
async def reject_payment(purchase_id: str, admin = Depends(get_admin_user)):
    """Reject a payment"""
    result = await db.purchases.update_one(
        {"id": purchase_id, "status": "pending_approval"},
        {"$set": {"status": "rejected", "rejected_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Compra no encontrada")
    
    return {"message": "Pago rechazado"}

@api_router.get("/admin/referral-ranking")
async def admin_get_referral_ranking(admin = Depends(get_admin_user)):
    """Get referral ranking for admin with full details"""
    month_start = get_current_month_start()
    
    pipeline = [
        {"$match": {"month": month_start.isoformat()}},
        {"$group": {"_id": "$referrer_id", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 20}
    ]
    
    results = await db.referrals.aggregate(pipeline).to_list(20)
    
    ranking = []
    for idx, entry in enumerate(results):
        user = await db.users.find_one({"id": entry["_id"]}, {"_id": 0})
        if user:
            ranking.append({
                "position": idx + 1,
                "user_id": entry["_id"],
                "name": f"{user['first_name']} {user['last_name']}",
                "email": user["email"],
                "phone": user.get("phone", ""),
                "monthly_referrals": entry["count"],
                "total_referrals": user.get("total_referrals", 0)
            })
    
    return {
        "month": month_start.strftime("%B %Y"),
        "prize": MONTHLY_REFERRAL_PRIZE,
        "ranking": ranking
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
