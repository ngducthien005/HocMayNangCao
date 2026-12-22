from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials

from app.modules.roadmap.schemas import RoadmapRecommendRequest, RoadmapResponse
from app.modules.roadmap.service import RoadmapService
from app.shared.security import AuthUser, bearer_scheme, get_current_user

router = APIRouter(prefix="/roadmap", tags=["Roadmap AI"])
_service = RoadmapService()


@router.post("/recommend", response_model=RoadmapResponse)
async def recommend_roadmap(
    payload: RoadmapRecommendRequest,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    _: Annotated[AuthUser, Depends(get_current_user)],
) -> RoadmapResponse:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Thiếu token xác thực.",
        )
    auth_header = f"Bearer {credentials.credentials}"
    return await _service.recommend(payload, auth_header=auth_header)
