namespace CoreApi.Modules.Curriculum;

public static class CurriculumGraph
{
    /// <summary>
    /// Kiểm tra xem việc thêm cạnh phụ thuộc (courseId cần prerequisiteId)
    /// có tạo ra chu trình trong đồ thị tiên quyết hay không (DFS).
    /// </summary>
    public static bool CreatesPrerequisiteCycle(
        IReadOnlyDictionary<int, HashSet<int>> prereqMap,
        int courseId,
        int prerequisiteId)
    {
        if (courseId == prerequisiteId)
            return true;

        var visited = new HashSet<int>();
        var stack = new Stack<int>();
        stack.Push(prerequisiteId);

        while (stack.Count > 0)
        {
            var current = stack.Pop();
            if (current == courseId)
                return true;
            if (!visited.Add(current))
                continue;

            if (prereqMap.TryGetValue(current, out var nextSet))
            {
                foreach (var next in nextSet)
                {
                    if (!visited.Contains(next))
                        stack.Push(next);
                }
            }
        }

        return false;
    }
}
