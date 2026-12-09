def creates_prerequisite_cycle(
    prereq_map: dict[int, set[int]],
    course_id: int,
    prerequisite_id: int,
) -> bool:
    """
    Kiểm tra xem việc thêm cạnh phụ thuộc (course_id cần prerequisite_id)
    có tạo ra chu trình trong đồ thị tiên quyết hay không (DFS).
    """
    if course_id == prerequisite_id:
        return True

    visited: set[int] = set()
    stack: list[int] = [prerequisite_id]
    while stack:
        current = stack.pop()
        if current == course_id:
            return True
        if current in visited:
            continue
        visited.add(current)
        for nxt in prereq_map.get(current, set()):
            if nxt not in visited:
                stack.append(nxt)
    return False
