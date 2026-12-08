from typing import Annotated
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.modules.roadmap.schemas import RoadmapRecommendRequest, RoadmapResponse
from app.modules.roadmap.service import RoadmapService
from app.shared.database import get_db
from app.shared.security import AuthUser, get_current_user

router = APIRouter(prefix="/roadmap", tags=["Roadmap AI"])
_service = RoadmapService()


@router.post("/recommend", response_model=RoadmapResponse)
async def recommend_roadmap(
    payload: RoadmapRecommendRequest,
    db: Annotated[Session, Depends(get_db)],
    user: Annotated[AuthUser, Depends(get_current_user)],
) -> RoadmapResponse:
    return await _service.recommend(db, user.user_id, payload)
