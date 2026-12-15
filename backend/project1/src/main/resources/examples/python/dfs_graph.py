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
parent = [-1] * n
order = []

def dfs(u):
    visited[u] = True
    order.append(u)
    for v in range(n):
        if adj[u][v] == 1 and not visited[v]:
            parent[v] = u
            dfs(v)

dfs(0)
print(" ".join(str(x) for x in order))
