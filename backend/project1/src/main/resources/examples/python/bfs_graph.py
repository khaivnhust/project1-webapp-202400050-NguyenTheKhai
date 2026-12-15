from collections import deque

adj = [
    [0, 1, 1, 0, 0, 0],
    [1, 0, 0, 1, 1, 0],
    [1, 0, 0, 0, 1, 1],
    [0, 1, 0, 0, 0, 1],
    [0, 1, 1, 0, 0, 1],
    [0, 0, 1, 1, 1, 0],
]
n = len(adj)
visited = [False] * n
dist = [-1] * n
parent = [-1] * n

q = deque()
visited[0] = True
dist[0] = 0
q.append(0)

order = []
while q:
    u = q.popleft()
    order.append(u)
    for v in range(n):
        if adj[u][v] == 1 and not visited[v]:
            visited[v] = True
            dist[v] = dist[u] + 1
            parent[v] = u
            q.append(v)

print(" ".join(str(x) for x in order))
