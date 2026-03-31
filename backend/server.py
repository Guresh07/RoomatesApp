from fastapi import FastAPI, APIRouter, Depends, HTTPException, status
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
from collections import defaultdict

from models import (
    UserCreate, UserLogin, User, Token, UserRole,
    GroupCreate, GroupUpdate, Group, GroupWithMembers, GroupInvitation,
    ExpenseCreate, ExpenseUpdate, Expense, ExpenseReview, ExpenseWithUser, ExpenseStatus,
    GroupMemberCreate, GroupMember,
    NotificationCreate, Notification,
    DashboardStats, GroupStats, ExpenseCategory,
    WorkCreate, Work, WorkAssignment, WorkAssignmentWithDetails, WorkType
)
from auth import (
    get_password_hash, verify_password, create_access_token,
    get_current_user, require_role
)
from email_service import send_group_invitation

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'roommates_db')]

# Create the main app without a prefix
app = FastAPI(title="RooMates API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# ===== AUTHENTICATION ENDPOINTS =====

@api_router.post("/auth/register", response_model=Token, status_code=status.HTTP_201_CREATED)
async def register(user_data: UserCreate):
    """Register a new user"""
    # Check if user already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Create new user
    user_id = str(uuid.uuid4())
    password_hash = get_password_hash(user_data.password)
    
    user_dict = {
        "id": user_id,
        "name": user_data.name,
        "email": user_data.email,
        "phone": user_data.phone,
        "password_hash": password_hash,
        "role": UserRole.MEMBER,
        "profile_image": None,
        "email_verified": False,
        "created_at": datetime.utcnow(),
        "last_active_at": datetime.utcnow()
    }
    
    await db.users.insert_one(user_dict)
    
    # Create access token
    access_token = create_access_token(data={"sub": user_id})
    
    user = User(**{k: v for k, v in user_dict.items() if k != "password_hash"})
    
    return Token(access_token=access_token, user=user)


@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    """Login user"""
    # Find user
    user_dict = await db.users.find_one({"email": credentials.email})
    if not user_dict:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Verify password
    if not verify_password(credentials.password, user_dict["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    # Update last active
    await db.users.update_one(
        {"id": user_dict["id"]},
        {"$set": {"last_active_at": datetime.utcnow()}}
    )
    
    # Create access token
    access_token = create_access_token(data={"sub": user_dict["id"]})
    
    user = User(**{k: v for k, v in user_dict.items() if k != "password_hash"})
    
    return Token(access_token=access_token, user=user)


@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    """Get current user info"""
    return current_user


# ===== USER ENDPOINTS =====

@api_router.get("/users", response_model=List[User])
async def get_users(
    current_user: User = Depends(require_role([UserRole.CENTRAL_ADMIN]))
):
    """Get all users (Central Admin only)"""
    users = await db.users.find().to_list(1000)
    return [User(**{k: v for k, v in user.items() if k != "password_hash"}) for user in users]


# ===== GROUP ENDPOINTS =====

@api_router.post("/groups", response_model=Group, status_code=status.HTTP_201_CREATED)
async def create_group(
    group_data: GroupCreate,
    current_user: User = Depends(get_current_user)
):
    """Create a new group"""
    group_id = str(uuid.uuid4())
    
    group_dict = {
        "id": group_id,
        "name": group_data.name,
        "description": group_data.description,
        "admin_id": current_user.id,
        "monthly_budget": group_data.monthly_budget,
        "current_balance": group_data.monthly_budget,
        "currency": group_data.currency,
        "start_date": datetime.utcnow(),
        "end_date": None,
        "is_active": True,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    await db.groups.insert_one(group_dict)
    
    # Add creator as admin member
    member_dict = {
        "id": str(uuid.uuid4()),
        "user_id": current_user.id,
        "group_id": group_id,
        "role": UserRole.GROUP_ADMIN,
        "joined_at": datetime.utcnow(),
        "is_active": True,
        "total_expenses": 0.0
    }
    await db.group_members.insert_one(member_dict)
    
    return Group(**group_dict)


@api_router.get("/groups", response_model=List[GroupWithMembers])
async def get_user_groups(current_user: User = Depends(get_current_user)):
    """Get all groups for current user"""
    # Find all group memberships for user
    memberships = await db.group_members.find(
        {"user_id": current_user.id, "is_active": True}
    ).to_list(1000)
    
    group_ids = [m["group_id"] for m in memberships]
    
    # Get groups
    groups = await db.groups.find({"id": {"$in": group_ids}}).to_list(1000)
    
    result = []
    for group in groups:
        # Get member count
        member_count = await db.group_members.count_documents(
            {"group_id": group["id"], "is_active": True}
        )
        group_with_members = GroupWithMembers(**group, member_count=member_count)
        result.append(group_with_members)
    
    return result


@api_router.get("/groups/{group_id}", response_model=GroupWithMembers)
async def get_group(
    group_id: str,
    current_user: User = Depends(get_current_user)
):
    """Get group details"""
    # Check if user is member
    membership = await db.group_members.find_one({
        "user_id": current_user.id,
        "group_id": group_id,
        "is_active": True
    })
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not a member of this group"
        )
    
    group = await db.groups.find_one({"id": group_id})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    # Get members
    memberships = await db.group_members.find(
        {"group_id": group_id, "is_active": True}
    ).to_list(1000)
    
    member_ids = [m["user_id"] for m in memberships]
    users = await db.users.find({"id": {"$in": member_ids}}).to_list(1000)
    
    members = [User(**{k: v for k, v in u.items() if k != "password_hash"}) for u in users]
    
    return GroupWithMembers(**group, members=members, member_count=len(members))


@api_router.put("/groups/{group_id}", response_model=Group)
async def update_group(
    group_id: str,
    group_data: GroupUpdate,
    current_user: User = Depends(get_current_user)
):
    """Update group (Admin only)"""
    group = await db.groups.find_one({"id": group_id})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    if group["admin_id"] != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only group admin can update group"
        )
    
    update_data = {k: v for k, v in group_data.dict(exclude_unset=True).items() if v is not None}
    update_data["updated_at"] = datetime.utcnow()
    
    await db.groups.update_one({"id": group_id}, {"$set": update_data})
    
    updated_group = await db.groups.find_one({"id": group_id})
    return Group(**updated_group)


@api_router.post("/groups/{group_id}/join", response_model=GroupMember)
async def join_group(
    group_id: str,
    current_user: User = Depends(get_current_user)
):
    """Join a group"""
    group = await db.groups.find_one({"id": group_id})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    # Check if already a member
    existing = await db.group_members.find_one({
        "user_id": current_user.id,
        "group_id": group_id
    })
    
    if existing:
        if existing["is_active"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Already a member"
            )
        else:
            # Reactivate membership
            await db.group_members.update_one(
                {"id": existing["id"]},
                {"$set": {"is_active": True, "joined_at": datetime.utcnow()}}
            )
            return GroupMember(**{**existing, "is_active": True})
    
    # Create new membership
    member_dict = {
        "id": str(uuid.uuid4()),
        "user_id": current_user.id,
        "group_id": group_id,
        "role": UserRole.MEMBER,
        "joined_at": datetime.utcnow(),
        "is_active": True,
        "total_expenses": 0.0
    }
    await db.group_members.insert_one(member_dict)
    
    return GroupMember(**member_dict)


# ===== EXPENSE ENDPOINTS =====

@api_router.post("/expenses", response_model=Expense, status_code=status.HTTP_201_CREATED)
async def create_expense(
    expense_data: ExpenseCreate,
    current_user: User = Depends(get_current_user)
):
    """Submit a new expense"""
    # Check if user is member of group
    membership = await db.group_members.find_one({
        "user_id": current_user.id,
        "group_id": expense_data.group_id,
        "is_active": True
    })
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not a member of this group"
        )
    
    expense_id = str(uuid.uuid4())
    
    expense_dict = {
        "id": expense_id,
        "group_id": expense_data.group_id,
        "user_id": current_user.id,
        "amount": expense_data.amount,
        "description": expense_data.description,
        "category": expense_data.category,
        "date": expense_data.date,
        "status": ExpenseStatus.PENDING,
        "receipt_image": expense_data.receipt_image,
        "submitted_at": datetime.utcnow(),
        "reviewed_at": None,
        "reviewed_by": None,
        "rejection_reason": None
    }
    
    await db.expenses.insert_one(expense_dict)
    
    # Create notification for group admin
    group = await db.groups.find_one({"id": expense_data.group_id})
    notification_dict = {
        "id": str(uuid.uuid4()),
        "user_id": group["admin_id"],
        "group_id": expense_data.group_id,
        "type": "EXPENSE_SUBMITTED",
        "title": "New Expense Submitted",
        "message": f"{current_user.name} submitted a {expense_data.category.value} expense of ${expense_data.amount}",
        "data": {"expense_id": expense_id},
        "is_read": False,
        "created_at": datetime.utcnow()
    }
    await db.notifications.insert_one(notification_dict)
    
    return Expense(**expense_dict)


@api_router.get("/expenses", response_model=List[ExpenseWithUser])
async def get_expenses(
    group_id: Optional[str] = None,
    status: Optional[ExpenseStatus] = None,
    current_user: User = Depends(get_current_user)
):
    """Get expenses"""
    query = {}
    
    if group_id:
        # Check if user is member
        membership = await db.group_members.find_one({
            "user_id": current_user.id,
            "group_id": group_id,
            "is_active": True
        })
        if not membership:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not a member of this group"
            )
        query["group_id"] = group_id
    else:
        # Get all groups user is member of
        memberships = await db.group_members.find({
            "user_id": current_user.id,
            "is_active": True
        }).to_list(1000)
        group_ids = [m["group_id"] for m in memberships]
        query["group_id"] = {"$in": group_ids}
    
    if status:
        query["status"] = status
    
    expenses = await db.expenses.find(query).sort("submitted_at", -1).to_list(1000)
    
    # Enrich with user info
    result = []
    for expense in expenses:
        user = await db.users.find_one({"id": expense["user_id"]})
        expense_with_user = ExpenseWithUser(
            **expense,
            user_name=user["name"],
            user_email=user["email"]
        )
        result.append(expense_with_user)
    
    return result


@api_router.put("/expenses/{expense_id}/review", response_model=Expense)
async def review_expense(
    expense_id: str,
    review_data: ExpenseReview,
    current_user: User = Depends(get_current_user)
):
    """Approve or reject an expense (Admin only)"""
    expense = await db.expenses.find_one({"id": expense_id})
    if not expense:
        raise HTTPException(status_code=404, detail="Expense not found")
    
    # Check if user is group admin
    group = await db.groups.find_one({"id": expense["group_id"]})
    if group["admin_id"] != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only group admin can review expenses"
        )
    
    if expense["status"] != ExpenseStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Expense already reviewed"
        )
    
    # Update expense
    update_data = {
        "status": review_data.status,
        "reviewed_at": datetime.utcnow(),
        "reviewed_by": current_user.id,
        "rejection_reason": review_data.rejection_reason
    }
    
    await db.expenses.update_one({"id": expense_id}, {"$set": update_data})
    
    # If approved, deduct from budget
    if review_data.status == ExpenseStatus.APPROVED:
        await db.groups.update_one(
            {"id": expense["group_id"]},
            {"$inc": {"current_balance": -expense["amount"]}}
        )
        
        # Update member total expenses
        await db.group_members.update_one(
            {"user_id": expense["user_id"], "group_id": expense["group_id"]},
            {"$inc": {"total_expenses": expense["amount"]}}
        )
    
    # Create notification for expense submitter
    notification_dict = {
        "id": str(uuid.uuid4()),
        "user_id": expense["user_id"],
        "group_id": expense["group_id"],
        "type": f"EXPENSE_{review_data.status.value}",
        "title": f"Expense {review_data.status.value.capitalize()}",
        "message": f"Your expense of ${expense['amount']} has been {review_data.status.value.lower()}",
        "data": {"expense_id": expense_id},
        "is_read": False,
        "created_at": datetime.utcnow()
    }
    await db.notifications.insert_one(notification_dict)
    
    updated_expense = await db.expenses.find_one({"id": expense_id})
    return Expense(**updated_expense)


# ===== ANALYTICS ENDPOINTS =====

@api_router.get("/analytics/dashboard", response_model=DashboardStats)
async def get_dashboard_stats(current_user: User = Depends(get_current_user)):
    """Get dashboard statistics"""
    # Get user's groups
    memberships = await db.group_members.find({
        "user_id": current_user.id,
        "is_active": True
    }).to_list(1000)
    group_ids = [m["group_id"] for m in memberships]
    
    # Total groups
    total_groups = len(group_ids)
    
    # Active groups
    active_groups = await db.groups.count_documents({
        "id": {"$in": group_ids},
        "is_active": True
    })
    
    # Total expenses
    expenses = await db.expenses.find({
        "group_id": {"$in": group_ids},
        "status": ExpenseStatus.APPROVED
    }).to_list(10000)
    total_expenses = sum(e["amount"] for e in expenses)
    
    # Pending approvals (if user is admin)
    admin_groups = await db.groups.find({
        "admin_id": current_user.id,
        "is_active": True
    }).to_list(1000)
    admin_group_ids = [g["id"] for g in admin_groups]
    
    pending_approvals = await db.expenses.count_documents({
        "group_id": {"$in": admin_group_ids},
        "status": ExpenseStatus.PENDING
    })
    
    return DashboardStats(
        total_groups=total_groups,
        total_expenses=total_expenses,
        pending_approvals=pending_approvals,
        active_groups=active_groups
    )


@api_router.get("/analytics/groups/{group_id}", response_model=GroupStats)
async def get_group_stats(
    group_id: str,
    current_user: User = Depends(get_current_user)
):
    """Get analytics for a specific group"""
    # Check if user is member
    membership = await db.group_members.find_one({
        "user_id": current_user.id,
        "group_id": group_id,
        "is_active": True
    })
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not a member of this group"
        )
    
    group = await db.groups.find_one({"id": group_id})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    # Get all expenses for group
    all_expenses = await db.expenses.find({"group_id": group_id}).to_list(10000)
    
    approved_expenses = [e for e in all_expenses if e["status"] == ExpenseStatus.APPROVED]
    pending_expenses = [e for e in all_expenses if e["status"] == ExpenseStatus.PENDING]
    
    total_spent = sum(e["amount"] for e in approved_expenses)
    remaining_budget = group["current_balance"]
    
    # Category breakdown
    category_breakdown = defaultdict(float)
    for expense in approved_expenses:
        category_breakdown[expense["category"]] += expense["amount"]
    
    # Member spending
    member_spending_dict = defaultdict(float)
    for expense in approved_expenses:
        member_spending_dict[expense["user_id"]] += expense["amount"]
    
    member_spending = []
    for user_id, amount in member_spending_dict.items():
        user = await db.users.find_one({"id": user_id})
        member_spending.append({
            "user_id": user_id,
            "user_name": user["name"],
            "amount": amount
        })
    member_spending.sort(key=lambda x: x["amount"], reverse=True)
    
    # Daily spending (last 30 days)
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)
    recent_expenses = [e for e in approved_expenses if e["date"] >= thirty_days_ago]
    
    daily_spending_dict = defaultdict(float)
    for expense in recent_expenses:
        date_key = expense["date"].strftime("%Y-%m-%d")
        daily_spending_dict[date_key] += expense["amount"]
    
    daily_spending = [
        {"date": date, "amount": amount}
        for date, amount in sorted(daily_spending_dict.items())
    ]
    
    return GroupStats(
        total_spent=total_spent,
        remaining_budget=remaining_budget,
        total_expenses=len(all_expenses),
        pending_expenses=len(pending_expenses),
        approved_expenses=len(approved_expenses),
        category_breakdown=dict(category_breakdown),
        member_spending=member_spending,
        daily_spending=daily_spending
    )


# ===== NOTIFICATION ENDPOINTS =====

@api_router.get("/notifications", response_model=List[Notification])
async def get_notifications(
    current_user: User = Depends(get_current_user),
    unread_only: bool = False
):
    """Get notifications for current user"""
    query = {"user_id": current_user.id}
    if unread_only:
        query["is_read"] = False
    
    notifications = await db.notifications.find(query).sort("created_at", -1).to_list(1000)
    return [Notification(**n) for n in notifications]


@api_router.put("/notifications/{notification_id}/read", response_model=Notification)
async def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user)
):
    """Mark notification as read"""
    notification = await db.notifications.find_one({
        "id": notification_id,
        "user_id": current_user.id
    })
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    await db.notifications.update_one(
        {"id": notification_id},
        {"$set": {"is_read": True}}
    )
    
    updated = await db.notifications.find_one({"id": notification_id})
    return Notification(**updated)


# ===== GROUP INVITATION ENDPOINT =====

@api_router.post("/groups/{group_id}/invite")
async def invite_to_group(
    group_id: str,
    invitation: GroupInvitation,
    current_user: User = Depends(get_current_user)
):
    """Send email invitation to join group"""
    # Check if user is group admin
    group = await db.groups.find_one({"id": group_id})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    if group["admin_id"] != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only group admin can invite members"
        )
    
    # Send invitation email
    try:
        success = send_group_invitation(
            to_email=invitation.email,
            inviter_name=current_user.name,
            group_name=group["name"],
            group_id=group_id
        )
        
        if success:
            return {"message": f"Invitation sent to {invitation.email}"}
        else:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to send invitation email"
            )
    except Exception as e:
        logger.error(f"Error sending invitation: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )


# ===== WORK/CHORE SCHEDULER ENDPOINTS =====

@api_router.post("/works", response_model=Work, status_code=status.HTTP_201_CREATED)
async def create_work(
    work_data: WorkCreate,
    current_user: User = Depends(get_current_user)
):
    """Create a new work/chore for a group"""
    # Check if user is member of group
    membership = await db.group_members.find_one({
        "user_id": current_user.id,
        "group_id": work_data.group_id,
        "is_active": True
    })
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not a member of this group"
        )
    
    work_id = str(uuid.uuid4())
    
    work_dict = {
        "id": work_id,
        "name": work_data.name,
        "work_type": work_data.work_type,
        "description": work_data.description,
        "group_id": work_data.group_id,
        "created_by": current_user.id,
        "is_active": True,
        "created_at": datetime.utcnow()
    }
    
    await db.works.insert_one(work_dict)
    
    return Work(**work_dict)


@api_router.get("/works", response_model=List[Work])
async def get_works(
    group_id: str,
    current_user: User = Depends(get_current_user)
):
    """Get all works for a group"""
    # Check if user is member
    membership = await db.group_members.find_one({
        "user_id": current_user.id,
        "group_id": group_id,
        "is_active": True
    })
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not a member of this group"
        )
    
    works = await db.works.find({
        "group_id": group_id,
        "is_active": True
    }).to_list(1000)
    
    return [Work(**work) for work in works]


@api_router.post("/works/assign")
async def assign_works_for_today(
    group_id: str,
    current_user: User = Depends(get_current_user)
):
    """Auto-assign works to members in rotation for today"""
    # Check if user is group admin
    group = await db.groups.find_one({"id": group_id})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    if group["admin_id"] != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only group admin can assign works"
        )
    
    # Get all active works for the group
    works = await db.works.find({
        "group_id": group_id,
        "is_active": True
    }).to_list(1000)
    
    if not works:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No works found for this group"
        )
    
    # Get all active members
    members = await db.group_members.find({
        "group_id": group_id,
        "is_active": True
    }).sort("joined_at", 1).to_list(1000)
    
    if not members:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No members found in this group"
        )
    
    # Check if already assigned for today
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start + timedelta(days=1)
    
    existing_assignments = await db.work_assignments.find({
        "group_id": group_id,
        "assigned_date": {"$gte": today_start, "$lt": today_end}
    }).to_list(1000)
    
    if existing_assignments:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Works already assigned for today"
        )
    
    # Get the count of previous assignments to determine rotation offset
    total_assignments = await db.work_assignments.count_documents({"group_id": group_id})
    rotation_offset = total_assignments % len(members)
    
    # Assign works in rotation
    assignments = []
    for i, work in enumerate(works):
        member_index = (i + rotation_offset) % len(members)
        member = members[member_index]
        
        assignment_dict = {
            "id": str(uuid.uuid4()),
            "work_id": work["id"],
            "user_id": member["user_id"],
            "group_id": group_id,
            "assigned_date": datetime.utcnow(),
            "status": "PENDING",
            "completed_at": None,
            "created_at": datetime.utcnow()
        }
        
        await db.work_assignments.insert_one(assignment_dict)
        assignments.append(assignment_dict)
        
        # Create notification for the assigned member
        user = await db.users.find_one({"id": member["user_id"]})
        notification_dict = {
            "id": str(uuid.uuid4()),
            "user_id": member["user_id"],
            "group_id": group_id,
            "type": "WORK_ASSIGNED",
            "title": "New Work Assigned",
            "message": f"You have been assigned: {work['name']}",
            "data": {"work_id": work["id"], "assignment_id": assignment_dict["id"]},
            "is_read": False,
            "created_at": datetime.utcnow()
        }
        await db.notifications.insert_one(notification_dict)
    
    return {"message": f"Assigned {len(assignments)} works successfully", "assignments": assignments}


@api_router.get("/works/assignments/today", response_model=List[WorkAssignmentWithDetails])
async def get_today_assignments(
    group_id: str,
    current_user: User = Depends(get_current_user)
):
    """Get today's work assignments for a group"""
    # Check if user is member
    membership = await db.group_members.find_one({
        "user_id": current_user.id,
        "group_id": group_id,
        "is_active": True
    })
    if not membership:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not a member of this group"
        )
    
    # Get today's date range
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start + timedelta(days=1)
    
    # Get assignments for today
    assignments = await db.work_assignments.find({
        "group_id": group_id,
        "assigned_date": {"$gte": today_start, "$lt": today_end}
    }).to_list(1000)
    
    # Enrich with work and user details
    result = []
    for assignment in assignments:
        work = await db.works.find_one({"id": assignment["work_id"]})
        user = await db.users.find_one({"id": assignment["user_id"]})
        
        if work and user:
            assignment_with_details = WorkAssignmentWithDetails(
                **assignment,
                work_name=work["name"],
                work_type=work["work_type"],
                user_name=user["name"]
            )
            result.append(assignment_with_details)
    
    return result


@api_router.put("/works/assignments/{assignment_id}/complete")
async def complete_work_assignment(
    assignment_id: str,
    current_user: User = Depends(get_current_user)
):
    """Mark a work assignment as completed"""
    assignment = await db.work_assignments.find_one({"id": assignment_id})
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    # Check if user is the assigned member or group admin
    group = await db.groups.find_one({"id": assignment["group_id"]})
    if assignment["user_id"] != current_user.id and group["admin_id"] != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to complete this assignment"
        )
    
    # Update assignment status
    await db.work_assignments.update_one(
        {"id": assignment_id},
        {
            "$set": {
                "status": "COMPLETED",
                "completed_at": datetime.utcnow()
            }
        }
    )
    
    return {"message": "Work marked as completed"}


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
