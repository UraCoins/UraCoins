#!/usr/bin/env python3
"""
AlDía Raffle App - Backend API Testing Suite
Tests all endpoints for the Colombian promotional raffle platform
"""

import requests
import sys
import json
from datetime import datetime, timedelta
from typing import Dict, Any, Optional

class AlDiaAPITester:
    def __init__(self, base_url: str = "https://rifaaldia.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update({'Content-Type': 'application/json'})
        
        # Test data
        self.admin_token = None
        self.user_token = None
        timestamp = datetime.now().strftime('%H%M%S')
        self.test_user_data = {
            "first_name": "Test",
            "last_name": "User",
            "email": f"test_{timestamp}@test.com",
            "phone": f"300{timestamp}",  # Unique phone number
            "document_number": f"123456{timestamp}",  # Unique document
            "birth_date": "1995-01-01",
            "password": "TestPass123!"
        }
        self.active_raffle_id = None
        self.verification_code = None
        
        # Test results
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        self.critical_issues = []

    def log(self, message: str, level: str = "INFO"):
        """Log test messages"""
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {level}: {message}")

    def make_request(self, method: str, endpoint: str, data: Dict = None, 
                    headers: Dict = None, expected_status: int = 200) -> tuple:
        """Make HTTP request and return (success, response_data, status_code)"""
        url = f"{self.base_url}/api/{endpoint.lstrip('/')}"
        
        request_headers = self.session.headers.copy()
        if headers:
            request_headers.update(headers)
            
        self.tests_run += 1
        
        try:
            if method.upper() == 'GET':
                response = self.session.get(url, headers=request_headers)
            elif method.upper() == 'POST':
                response = self.session.post(url, json=data, headers=request_headers)
            elif method.upper() == 'PUT':
                response = self.session.put(url, json=data, headers=request_headers)
            elif method.upper() == 'DELETE':
                response = self.session.delete(url, headers=request_headers)
            else:
                raise ValueError(f"Unsupported method: {method}")
            
            success = response.status_code == expected_status
            
            if success:
                self.tests_passed += 1
                self.log(f"✅ {method} {endpoint} - Status: {response.status_code}")
            else:
                self.log(f"❌ {method} {endpoint} - Expected {expected_status}, got {response.status_code}")
                self.failed_tests.append({
                    "endpoint": endpoint,
                    "method": method,
                    "expected": expected_status,
                    "actual": response.status_code,
                    "response": response.text[:200] if response.text else ""
                })
                
                # Mark as critical if it's a core endpoint
                if response.status_code >= 500 or endpoint in ['/health', '/auth/login', '/raffles/active']:
                    self.critical_issues.append({
                        "endpoint": endpoint,
                        "issue": f"Status {response.status_code}",
                        "impact": "Core functionality affected"
                    })
            
            try:
                response_data = response.json() if response.text else {}
            except json.JSONDecodeError:
                response_data = {"raw_response": response.text}
                
            return success, response_data, response.status_code
            
        except Exception as e:
            self.log(f"❌ {method} {endpoint} - Error: {str(e)}")
            self.failed_tests.append({
                "endpoint": endpoint,
                "method": method,
                "error": str(e)
            })
            self.critical_issues.append({
                "endpoint": endpoint,
                "issue": f"Request failed: {str(e)}",
                "impact": "Cannot reach endpoint"
            })
            return False, {}, 0

    def test_health_endpoints(self):
        """Test basic health and connectivity"""
        self.log("=== Testing Health Endpoints ===")
        
        # Test root endpoint
        success, data, _ = self.make_request('GET', '/')
        if success:
            self.log(f"Root endpoint: {data.get('message', 'OK')}")
        
        # Test health endpoint
        success, data, _ = self.make_request('GET', '/health')
        if success:
            self.log(f"Health check: {data.get('status', 'OK')}")

    def test_admin_setup(self):
        """Test admin user creation and login"""
        self.log("=== Testing Admin Setup ===")
        
        # Create admin user (setup endpoint)
        success, data, _ = self.make_request('POST', '/setup/create-admin')
        if success:
            self.log("Admin user setup completed")
        
        # Login as admin
        admin_creds = {
            "email": "admin@aldia.co",
            "password": "Admin123!"
        }
        
        success, data, _ = self.make_request('POST', '/auth/login', admin_creds)
        if success and 'access_token' in data:
            self.admin_token = data['access_token']
            self.session.headers['Authorization'] = f'Bearer {self.admin_token}'
            self.log("✅ Admin login successful")
            return True
        else:
            self.log("❌ Admin login failed")
            return False

    def test_sample_raffle_setup(self):
        """Create sample raffle for testing"""
        self.log("=== Setting Up Sample Raffle ===")
        
        success, data, _ = self.make_request('POST', '/setup/create-sample-raffle')
        if success:
            self.active_raffle_id = data.get('raffle_id')
            self.log(f"Sample raffle created: {self.active_raffle_id}")
            return True
        return False

    def test_user_registration(self):
        """Test user registration flow"""
        self.log("=== Testing User Registration ===")
        
        success, data, _ = self.make_request('POST', '/auth/register', self.test_user_data, expected_status=200)
        if success and 'access_token' in data:
            self.user_token = data['access_token']
            self.log("✅ User registration successful")
            
            # Check user data
            user = data.get('user', {})
            if user.get('email') == self.test_user_data['email']:
                self.log("✅ User data correctly returned")
            else:
                self.log("❌ User data mismatch")
                
            return True
        else:
            self.log("❌ User registration failed")
            return False

    def test_phone_verification(self):
        """Test phone verification flow"""
        self.log("=== Testing Phone Verification ===")
        
        if not self.user_token:
            self.log("❌ No user token for verification")
            return False
        
        # Set user token for authenticated requests
        headers = {'Authorization': f'Bearer {self.user_token}'}
        
        # Request verification code resend to get debug code
        success, data, _ = self.make_request('POST', '/auth/resend-code', headers=headers)
        if success and 'debug_code' in data:
            self.verification_code = data['debug_code']
            self.log(f"Got verification code: {self.verification_code}")
            
            # Verify the code
            verify_data = {"code": self.verification_code}
            success, _, _ = self.make_request('POST', '/auth/verify-phone', verify_data, headers=headers)
            if success:
                self.log("✅ Phone verification successful")
                return True
        
        self.log("❌ Phone verification failed")
        return False

    def test_raffle_endpoints(self):
        """Test raffle-related endpoints"""
        self.log("=== Testing Raffle Endpoints ===")
        
        # Get active raffle
        success, data, _ = self.make_request('GET', '/raffles/active')
        if success:
            if data:  # Not null
                self.active_raffle_id = data.get('id')
                self.log(f"✅ Active raffle found: {data.get('name')}")
                self.log(f"   Progress: {data.get('progress_percentage', 0)}%")
                self.log(f"   Sold: {data.get('sold_tickets', 0)}/{data.get('total_tickets', 0)}")
            else:
                self.log("ℹ️ No active raffle (expected for fresh setup)")
        
        # Get raffle history
        success, data, _ = self.make_request('GET', '/raffles/history')
        if success:
            self.log(f"✅ Raffle history: {len(data)} completed raffles")
        
        # Get packages
        success, data, _ = self.make_request('GET', '/packages')
        if success and isinstance(data, list) and len(data) > 0:
            self.log(f"✅ Package options: {len(data)} packages available")
            for pkg in data[:2]:  # Show first 2
                self.log(f"   {pkg.get('label', 'Package')}: {pkg.get('price', 0)} COP")
        
        # Get specific raffle if we have ID
        if self.active_raffle_id:
            success, data, _ = self.make_request('GET', f'/raffles/{self.active_raffle_id}')
            if success:
                self.log(f"✅ Specific raffle details retrieved")

    def test_ranking_endpoint(self):
        """Test ranking endpoint"""
        self.log("=== Testing Ranking Endpoint ===")
        
        if not self.active_raffle_id:
            self.log("ℹ️ No active raffle ID for ranking test")
            return
        
        success, data, _ = self.make_request('GET', f'/ranking/{self.active_raffle_id}')
        if success:
            self.log(f"✅ Ranking retrieved: {len(data)} entries")

    def test_user_registration_with_referral(self):
        """Test user registration with referral code"""
        self.log("=== Testing User Registration with Referral ===")
        
        # First create a user to get a referral code
        if not self.test_user_registration():
            return False
        
        # Get the referral code from the first user
        if not self.user_token:
            return False
        
        headers = {'Authorization': f'Bearer {self.user_token}'}
        success, data, _ = self.make_request('GET', '/referrals/my-info', headers=headers)
        
        if not success:
            self.log("❌ Could not get referral info")
            return False
        
        referral_code = data.get('referral_code')
        if not referral_code:
            self.log("❌ No referral code found")
            return False
        
        # Create second user with referral
        timestamp2 = datetime.now().strftime('%H%M%S') + "2"
        second_user_data = {
            "first_name": "Referred",
            "last_name": "User",
            "email": f"referred_{timestamp2}@test.com",
            "phone": f"300{timestamp2}",  # Unique phone
            "document_number": f"987654{timestamp2}",  # Unique document
            "birth_date": "1995-01-01",
            "password": "TestPass123!",
            "referred_by": referral_code
        }
        
        success, data, _ = self.make_request('POST', '/auth/register', second_user_data)
        if success:
            self.log(f"✅ User registration with referral successful")
            self.log(f"   Referral code used: {referral_code}")
            return True
        else:
            self.log("❌ User registration with referral failed")
            return False

    def test_user_tickets(self):
        """Test user ticket retrieval"""
        self.log("=== Testing User Tickets ===")
        
        if not self.user_token:
            self.log("❌ No user token for tickets test")
            return
        
        headers = {'Authorization': f'Bearer {self.user_token}'}
        
        # Get my tickets
        success, data, _ = self.make_request('GET', '/tickets/my-tickets', headers=headers)
        if success:
            self.log(f"✅ User tickets retrieved: {len(data)} tickets")
        
        # Get my purchases
        success, data, _ = self.make_request('GET', '/tickets/my-purchases', headers=headers)
        if success:
            self.log(f"✅ User purchases retrieved: {len(data)} purchases")

    def test_referral_system(self):
        """Test referral system endpoints"""
        self.log("=== Testing Referral System ===")
        
        if not self.user_token:
            self.log("❌ No user token for referral tests")
            return False
        
        headers = {'Authorization': f'Bearer {self.user_token}'}
        
        # Get my referral info
        success, data, _ = self.make_request('GET', '/referrals/my-info', headers=headers)
        if success:
            referral_code = data.get('referral_code', '')
            if referral_code.startswith('ALDIA-') and len(referral_code) == 12:
                self.log(f"✅ Referral code format correct: {referral_code}")
            else:
                self.log(f"❌ Invalid referral code format: {referral_code}")
            
            self.log(f"   Total referrals: {data.get('total_referrals', 0)}")
            self.log(f"   Monthly referrals: {data.get('monthly_referrals', 0)}")
            self.log(f"   Free tickets earned: {data.get('free_tickets_earned', 0)}")
            self.log(f"   Referral link: {data.get('referral_link', '')[:50]}...")
            
            # Test referral code validation
            if referral_code:
                success_val, val_data, _ = self.make_request('GET', f'/referrals/validate/{referral_code}')
                if success_val and val_data.get('valid'):
                    self.log(f"✅ Referral code validation works")
                else:
                    self.log(f"❌ Referral code validation failed")
        
        # Get referral ranking
        success, data, _ = self.make_request('GET', '/referrals/ranking')
        if success:
            self.log(f"✅ Referral ranking: {len(data)} entries")
        
        # Get my rewards
        success, data, _ = self.make_request('GET', '/referrals/my-rewards', headers=headers)
        if success:
            rewards = data.get('rewards', [])
            self.log(f"✅ My rewards: {len(rewards)} pending rewards")
        
        return True

    def test_nequi_payment_flow(self):
        """Test Nequi payment system"""
        self.log("=== Testing Nequi Payment Flow ===")
        
        if not self.user_token or not self.active_raffle_id:
            self.log("❌ Missing user token or raffle ID for payment test")
            return False
        
        headers = {'Authorization': f'Bearer {self.user_token}'}
        
        # Create a purchase (should return pending_payment status)
        purchase_data = {
            "raffle_id": self.active_raffle_id,
            "package_tickets": 3
        }
        
        success, data, _ = self.make_request('POST', '/tickets/buy', purchase_data, headers=headers)
        if success:
            purchase_id = data.get('id')
            status = data.get('status')
            
            if status == 'pending_payment':
                self.log(f"✅ Purchase created with pending_payment status")
                
                # Get payment info
                success_info, info_data, _ = self.make_request('GET', f'/payment/info/{purchase_id}', headers=headers)
                if success_info:
                    nequi_number = info_data.get('nequi_number')
                    if nequi_number == '3013375420':
                        self.log(f"✅ Correct Nequi number: {nequi_number}")
                    else:
                        self.log(f"❌ Wrong Nequi number: {nequi_number}")
                    
                    self.log(f"   Holder: {info_data.get('nequi_holder')}")
                    self.log(f"   Amount: {info_data.get('amount')} COP")
                    self.log(f"   Reference: {info_data.get('reference')}")
                    
                    # Submit payment proof
                    proof_data = {
                        "purchase_id": purchase_id,
                        "proof_description": "Test payment proof - Nequi transfer completed"
                    }
                    
                    success_proof, _, _ = self.make_request('POST', '/payment/submit-proof', proof_data, headers=headers)
                    if success_proof:
                        self.log(f"✅ Payment proof submitted successfully")
                        return purchase_id
                    else:
                        self.log(f"❌ Payment proof submission failed")
                else:
                    self.log(f"❌ Failed to get payment info")
            else:
                self.log(f"❌ Purchase status should be pending_payment, got: {status}")
        else:
            self.log(f"❌ Purchase creation failed")
        
        return None

    def test_admin_payment_approval(self, purchase_id=None):
        """Test admin payment approval system"""
        self.log("=== Testing Admin Payment Approval ===")
        
        if not self.admin_token:
            self.log("❌ No admin token for payment approval tests")
            return
        
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        
        # Get pending payments
        success, data, _ = self.make_request('GET', '/admin/pending-payments', headers=headers)
        if success:
            self.log(f"✅ Pending payments retrieved: {len(data)} payments")
            
            if len(data) > 0:
                # Use the first pending payment or the one we created
                test_purchase_id = purchase_id if purchase_id else data[0].get('id')
                
                if test_purchase_id:
                    # Test approve payment
                    success_approve, approve_data, _ = self.make_request('POST', f'/admin/approve-payment/{test_purchase_id}', headers=headers)
                    if success_approve:
                        self.log(f"✅ Payment approved successfully")
                        ticket_numbers = approve_data.get('ticket_numbers', [])
                        self.log(f"   Tickets assigned: {len(ticket_numbers)}")
                        if ticket_numbers:
                            self.log(f"   Sample numbers: {', '.join(ticket_numbers[:3])}")
                    else:
                        self.log(f"❌ Payment approval failed")
        else:
            self.log(f"❌ Failed to get pending payments")

    def test_admin_referral_ranking(self):
        """Test admin referral ranking endpoint"""
        self.log("=== Testing Admin Referral Ranking ===")
        
        if not self.admin_token:
            self.log("❌ No admin token for admin referral tests")
            return
        
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        
        success, data, _ = self.make_request('GET', '/admin/referral-ranking', headers=headers)
        if success:
            self.log(f"✅ Admin referral ranking retrieved")
            self.log(f"   Month: {data.get('month', 'N/A')}")
            self.log(f"   Prize: {data.get('prize', 0)} COP")
            ranking = data.get('ranking', [])
            self.log(f"   Entries: {len(ranking)} users")
            
            if ranking:
                top_user = ranking[0]
                self.log(f"   Top referrer: {top_user.get('name', 'N/A')} ({top_user.get('monthly_referrals', 0)} refs)")
        else:
            self.log(f"❌ Failed to get admin referral ranking")

    def test_admin_endpoints(self):
        """Test admin-specific endpoints"""
        self.log("=== Testing Admin Endpoints ===")
        
        if not self.admin_token:
            self.log("❌ No admin token for admin tests")
            return
        
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        
        # Get dashboard
        success, data, _ = self.make_request('GET', '/admin/dashboard', headers=headers)
        if success:
            self.log(f"✅ Admin dashboard: {data.get('total_users', 0)} users, {data.get('total_raffles', 0)} raffles")
        
        # Get all raffles
        success, data, _ = self.make_request('GET', '/admin/raffles', headers=headers)
        if success:
            self.log(f"✅ Admin raffles list: {len(data)} raffles")
        
        # Get claims
        success, data, _ = self.make_request('GET', '/admin/claims', headers=headers)
        if success:
            self.log(f"✅ Admin claims list: {len(data)} claims")

    def test_create_new_raffle(self):
        """Test creating a new raffle"""
        self.log("=== Testing Raffle Creation ===")
        
        if not self.admin_token:
            self.log("❌ No admin token for raffle creation")
            return
        
        headers = {'Authorization': f'Bearer {self.admin_token}'}
        
        raffle_data = {
            "name": f"Test Raffle {datetime.now().strftime('%H:%M:%S')}",
            "description": "Test raffle created by automated testing",
            "prize_amount": 500000,
            "total_tickets": 50,
            "ticket_price": 1000
        }
        
        success, data, _ = self.make_request('POST', '/admin/raffles', raffle_data, headers=headers, expected_status=200)
        if success:
            self.log(f"✅ New raffle created: {data.get('name')}")
            return data.get('id')
        else:
            self.log("❌ Raffle creation failed")
            return None

    def run_all_tests(self):
        """Run complete test suite"""
        self.log("🚀 Starting AlDía API Test Suite")
        self.log(f"Testing against: {self.base_url}")
        
        # Basic connectivity
        self.test_health_endpoints()
        
        # Admin setup and login
        if not self.test_admin_setup():
            self.log("❌ Admin setup failed - stopping critical tests")
            return self.generate_report()
        
        # Sample raffle setup
        self.test_sample_raffle_setup()
        
        # User registration and verification
        if self.test_user_registration():
            self.test_phone_verification()
        
        # Test referral system
        self.test_referral_system()
        self.test_user_registration_with_referral()
        
        # Raffle functionality
        self.test_raffle_endpoints()
        self.test_ranking_endpoint()
        
        # Nequi payment flow
        purchase_id = self.test_nequi_payment_flow()
        self.test_user_tickets()
        
        # Admin functionality
        self.test_admin_endpoints()
        self.test_admin_referral_ranking()
        if purchase_id:
            self.test_admin_payment_approval(purchase_id)
        self.test_create_new_raffle()
        
        return self.generate_report()

    def generate_report(self):
        """Generate test report"""
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        
        self.log("\n" + "="*50)
        self.log("📊 TEST RESULTS SUMMARY")
        self.log("="*50)
        self.log(f"Tests Run: {self.tests_run}")
        self.log(f"Tests Passed: {self.tests_passed}")
        self.log(f"Tests Failed: {len(self.failed_tests)}")
        self.log(f"Success Rate: {success_rate:.1f}%")
        self.log(f"Critical Issues: {len(self.critical_issues)}")
        
        if self.failed_tests:
            self.log("\n❌ FAILED TESTS:")
            for test in self.failed_tests[:5]:  # Show first 5
                self.log(f"  • {test.get('method', 'GET')} {test.get('endpoint', 'unknown')}")
                if 'error' in test:
                    self.log(f"    Error: {test['error']}")
                else:
                    self.log(f"    Expected {test.get('expected', '?')}, got {test.get('actual', '?')}")
        
        if self.critical_issues:
            self.log("\n🚨 CRITICAL ISSUES:")
            for issue in self.critical_issues:
                self.log(f"  • {issue['endpoint']}: {issue['issue']}")
        
        # Return status for main script
        return 0 if success_rate >= 80 and len(self.critical_issues) == 0 else 1

def main():
    """Main test execution"""
    tester = AlDiaAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())