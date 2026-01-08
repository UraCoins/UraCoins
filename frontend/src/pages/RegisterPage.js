import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { toast } from 'sonner';
import { Loader2, Mail, Lock, User, Phone, CreditCard, Calendar, ArrowRight, ArrowLeft, Gift } from 'lucide-react';

const LOGO_URL = "https://customer-assets.emergentagent.com/job_c3464ba8-5a89-41fc-9f12-72a11cc6063b/artifacts/hu8fw5xx_LOGO%20ALDIA.PNG";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [referrerName, setReferrerName] = useState('');
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    document_number: '',
    birth_date: '',
    password: '',
    confirm_password: '',
    referred_by: searchParams.get('ref') || '',
  });

  // Validate referral code on mount
  useEffect(() => {
    const validateRef = async () => {
      const refCode = searchParams.get('ref');
      if (refCode) {
        try {
          const result = await api.validateReferralCode(refCode);
          setReferrerName(result.referrer_name);
        } catch (error) {
          // Invalid code, clear it
          setFormData(prev => ({ ...prev, referred_by: '' }));
        }
      }
    };
    validateRef();
  }, [searchParams]);

  const handleChange = (field) => (e) => {
    setFormData({ ...formData, [field]: e.target.value });
  };

  const validateStep1 = () => {
    if (!formData.first_name || !formData.last_name) {
      toast.error('Por favor completa tu nombre');
      return false;
    }
    if (!formData.email || !formData.email.includes('@')) {
      toast.error('Por favor ingresa un correo válido');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (!formData.phone || formData.phone.length < 10) {
      toast.error('Por favor ingresa un teléfono válido');
      return false;
    }
    if (!formData.document_number) {
      toast.error('Por favor ingresa tu documento');
      return false;
    }
    if (!formData.birth_date) {
      toast.error('Por favor ingresa tu fecha de nacimiento');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setStep(3);
    }
  };

  const handleBack = () => {
    setStep(step - 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (formData.password !== formData.confirm_password) {
      toast.error('Las contraseñas no coinciden');
      return;
    }

    if (formData.password.length < 6) {
      toast.error('La contraseña debe tener al menos 6 caracteres');
      return;
    }

    setLoading(true);

    try {
      const { confirm_password, ...userData } = formData;
      // Add country code if not present
      if (!userData.phone.startsWith('+')) {
        userData.phone = '+57' + userData.phone.replace(/^0/, '');
      }
      
      await register(userData);
      toast.success('¡Registro exitoso! Verifica tu teléfono');
      navigate('/verify-phone');
    } catch (error) {
      const message = error.response?.data?.detail || 'Error al registrarse';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Logo */}
        <div className="text-center">
          <div className="inline-block bg-slate-800 rounded-xl px-4 py-2 mb-2">
            <img 
              src={LOGO_URL} 
              alt="AlDía" 
              className="h-14"
            />
          </div>
        </div>

        {/* Referral Banner */}
        {referrerName && (
          <Card className="bg-primary/10 border-primary/20">
            <CardContent className="p-4 flex items-center gap-3">
              <Gift className="w-8 h-8 text-primary" />
              <div>
                <p className="font-medium text-sm">Invitado por <strong>{referrerName}</strong></p>
                <p className="text-xs text-muted-foreground">¡Bienvenido a AlDía!</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Progress Steps */}
        <div className="flex items-center justify-center gap-2">
          {[1, 2, 3].map((s) => (
            <div 
              key={s}
              className={`w-3 h-3 rounded-full transition-colors ${
                s <= step ? 'bg-primary' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>

        {/* Register Card */}
        <Card className="card-base" data-testid="register-card">
          <CardHeader className="text-center pb-4">
            <CardTitle className="heading-3">
              {step === 1 && 'Datos Personales'}
              {step === 2 && 'Información de Contacto'}
              {step === 3 && 'Crea tu Contraseña'}
            </CardTitle>
            <CardDescription>
              Paso {step} de 3
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Step 1: Personal Info */}
              {step === 1 && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="first_name">Nombre</Label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="first_name"
                        placeholder="Tu nombre"
                        value={formData.first_name}
                        onChange={handleChange('first_name')}
                        className="input-base pl-12"
                        data-testid="register-first-name"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="last_name">Apellido</Label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="last_name"
                        placeholder="Tu apellido"
                        value={formData.last_name}
                        onChange={handleChange('last_name')}
                        className="input-base pl-12"
                        data-testid="register-last-name"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Correo electrónico</Label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="email"
                        type="email"
                        placeholder="tu@correo.com"
                        value={formData.email}
                        onChange={handleChange('email')}
                        className="input-base pl-12"
                        data-testid="register-email"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Step 2: Contact Info */}
              {step === 2 && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Teléfono celular</Label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="phone"
                        type="tel"
                        placeholder="3001234567"
                        value={formData.phone}
                        onChange={handleChange('phone')}
                        className="input-base pl-12"
                        data-testid="register-phone"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">Sin código de país (+57)</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="document_number">Número de documento</Label>
                    <div className="relative">
                      <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="document_number"
                        placeholder="Cédula o documento"
                        value={formData.document_number}
                        onChange={handleChange('document_number')}
                        className="input-base pl-12"
                        data-testid="register-document"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="birth_date">Fecha de nacimiento</Label>
                    <div className="relative">
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="birth_date"
                        type="date"
                        value={formData.birth_date}
                        onChange={handleChange('birth_date')}
                        className="input-base pl-12"
                        data-testid="register-birthdate"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">Debes tener al menos 16 años</p>
                  </div>
                </>
              )}

              {/* Step 3: Password */}
              {step === 3 && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="password">Contraseña</Label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="password"
                        type="password"
                        placeholder="Mínimo 6 caracteres"
                        value={formData.password}
                        onChange={handleChange('password')}
                        className="input-base pl-12"
                        data-testid="register-password"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirm_password">Confirmar contraseña</Label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="confirm_password"
                        type="password"
                        placeholder="Repite tu contraseña"
                        value={formData.confirm_password}
                        onChange={handleChange('confirm_password')}
                        className="input-base pl-12"
                        data-testid="register-confirm-password"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Navigation Buttons */}
              <div className="flex gap-3">
                {step > 1 && (
                  <Button 
                    type="button"
                    variant="outline"
                    onClick={handleBack}
                    className="flex-1 h-12 rounded-full"
                    data-testid="register-back"
                  >
                    <ArrowLeft className="w-5 h-5 mr-2" />
                    Atrás
                  </Button>
                )}
                
                {step < 3 ? (
                  <Button 
                    type="button"
                    onClick={handleNext}
                    className="flex-1 btn-primary h-12"
                    data-testid="register-next"
                  >
                    Siguiente
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </Button>
                ) : (
                  <Button 
                    type="submit"
                    className="flex-1 btn-primary h-12"
                    disabled={loading}
                    data-testid="register-submit"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        Crear Cuenta
                        <ArrowRight className="w-5 h-5 ml-2" />
                      </>
                    )}
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Login Link */}
        <p className="text-center text-sm text-muted-foreground">
          ¿Ya tienes cuenta?{' '}
          <Link 
            to="/login" 
            className="text-primary font-medium hover:underline"
            data-testid="login-link"
          >
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  );
}
