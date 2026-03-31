#!/usr/bin/env python3
"""
Test Work Scheduler - final version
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

def test_work_scheduler_final():
    """Test work scheduler functionality"""
    
    # Login first
    log("=== Testing Work Scheduler ===")
    log("Login as alice@demo.com...")
    
    login_data = {"email": DEMO_EMAIL, "password": DEMO_PASSWORD}
    response = requests.post(f"{BASE_URL}/auth/login", json=login_data)
    if response.status_code != 200:
        log(f"❌ Login failed: {response.text}")
        return False
        
    token = response.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    log("✅ Login successful")
    
    # 1. Get all works for group
    log("1. Get all works for group...")
    response = requests.get(f"{BASE_URL}/works?group_id={DEMO_GROUP_ID}", headers=headers)
    if response.status_code != 200:
        log(f"❌ Get works failed: {response.text}")
        return False
    
    works = response.json()
    log(f"✅ Retrieved {len(works)} works for group")
    for work in works:
        log(f"  - {work['name']} ({work['work_type']})")
    
    # 2. Get today's assignments
    log("2. Get today's assignments...")
    response = requests.get(f"{BASE_URL}/works/assignments/today?group_id={DEMO_GROUP_ID}", headers=headers)
    if response.status_code != 200:
        log(f"❌ Get today's assignments failed: {response.text}")
        return False
    
    today_assignments = response.json()
    log(f"✅ Today's assignments: {len(today_assignments)} assignments")
    
    for assignment in today_assignments:
        user_name = assignment.get('user_name', 'Unknown')
        log(f"  - {assignment['work_name']} assigned to {user_name} (Status: {assignment['status']})")
    
    # 3. Test completing an assignment if any are pending
    pending_assignments = [a for a in today_assignments if a['status'] == 'PENDING']
    if pending_assignments:
        assignment_id = pending_assignments[0]["id"]
        work_name = pending_assignments[0]["work_name"]
        log(f"3. Complete assignment {assignment_id} ({work_name})...")
        response = requests.put(f"{BASE_URL}/works/assignments/{assignment_id}/complete", headers=headers)
        if response.status_code != 200:
            log(f"❌ Complete assignment failed: {response.text}")
            return False
        
        completed_assignment = response.json()
        log(f"✅ Assignment completed: {work_name}")
        log(f"   Status: {completed_assignment.get('status', 'COMPLETED')}")
    else:
        log("3. No pending assignments to complete")
    
    log("🎉 Work Scheduler tests passed!")
    return True

if __name__ == "__main__":
    success = test_work_scheduler_final()
    if not success:
        exit(1)