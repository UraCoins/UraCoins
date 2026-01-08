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
        self.test_user_data = {
            "first_name": "Test",
            "last_name": "User",
            "email": f"test_{datetime.now().strftime('%H%M%S')}@test.com",
            "phone": "3001234567",
            "document_number": "1234567890",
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

    def test_ticket_purchase(self):
        """Test ticket purchase flow"""
        self.log("=== Testing Ticket Purchase ===")
        
        if not self.user_token or not self.active_raffle_id:
            self.log("❌ Missing user token or raffle ID for purchase test")
            return False
        
        headers = {'Authorization': f'Bearer {self.user_token}'}
        
        # Try to buy 3 tickets (smallest package)
        purchase_data = {
            "raffle_id": self.active_raffle_id,
            "package_tickets": 3
        }
        
        success, data, _ = self.make_request('POST', '/tickets/buy', purchase_data, headers=headers, expected_status=200)
        if success:
            self.log(f"✅ Ticket purchase successful")
            self.log(f"   Tickets: {data.get('total_tickets', 0)}")
            self.log(f"   Amount: {data.get('amount_paid', 0)} COP")
            self.log(f"   Numbers: {', '.join(data.get('ticket_numbers', [])[:3])}...")
            return True
        else:
            self.log("❌ Ticket purchase failed")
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
        
        # Raffle functionality
        self.test_raffle_endpoints()
        self.test_ranking_endpoint()
        
        # Ticket purchase (requires verified user)
        self.test_ticket_purchase()
        self.test_user_tickets()
        
        # Admin functionality
        self.test_admin_endpoints()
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