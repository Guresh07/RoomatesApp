#!/usr/bin/env python3
"""
Test Work Scheduler - check existing assignments (fixed)
"""

import requests
import json
from datetime import datetime

# Configuration
BASE_URL = "https://group-finance-hub-8.preview.emergentagent.com/api"
DEMO_EMAIL = "alice@demo.com"
DEMO_PASSWORD = "demo123"
DEMO_GROUP_ID = "a322414e-7bfe-4513-b97b-95e994123132"

def log(message):
    timestamp = datetime.now().strftime("%H:%M:%S")
    print(f"[{timestamp}] {message}")

def test_existing_assignments():
    """Test existing work assignments"""
    
    # Login first
    log("=== Testing Existing Work Assignments ===")
    log("Login as alice@demo.com...")
    
    login_data = {"email": DEMO_EMAIL, "password": DEMO_PASSWORD}
    response = requests.post(f"{BASE_URL}/auth/login", json=login_data)
    if response.status_code != 200:
        log(f"❌ Login failed: {response.text}")
        return False
        
    token = response.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    log("✅ Login successful")
    
    # Get today's assignments
    log("1. Get today's assignments...")
    response = requests.get(f"{BASE_URL}/works/assignments/today?group_id={DEMO_GROUP_ID}", headers=headers)
    if response.status_code != 200:
        log(f"❌ Get today's assignments failed: {response.text}")
        return False
    
    today_assignments = response.json()
    log(f"✅ Today's assignments: {len(today_assignments)} assignments")
    
    # Print first assignment structure for debugging
    if today_assignments:
        log(f"Assignment structure: {json.dumps(today_assignments[0], indent=2)}")
    
    for assignment in today_assignments:
        assigned_to = assignment.get('assigned_to_name', assignment.get('assigned_to', 'Unknown'))
        log(f"  - {assignment['work_name']} assigned to {assigned_to} (Status: {assignment['status']})")
    
    # Test completing an assignment if any are pending
    pending_assignments = [a for a in today_assignments if a['status'] == 'PENDING']
    if pending_assignments:
        assignment_id = pending_assignments[0]["id"]
        log(f"2. Complete assignment {assignment_id}...")
        response = requests.put(f"{BASE_URL}/works/assignments/{assignment_id}/complete", headers=headers)
        if response.status_code != 200:
            log(f"❌ Complete assignment failed: {response.text}")
            return False
        
        completed_assignment = response.json()
        log(f"✅ Assignment completed: {completed_assignment['work_name']}")
    else:
        log("2. No pending assignments to complete")
    
    log("🎉 Work Scheduler verification passed!")
    return True

if __name__ == "__main__":
    success = test_existing_assignments()
    if not success:
        exit(1)