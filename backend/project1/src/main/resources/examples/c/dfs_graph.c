#include <stdio.h>

void dfs(int u, int adj[6][6], int visited[6], int parent[6], int n) {
    visited[u] = 1;
    printf("%d ", u);
    for (int v = 0; v < n; v++) {
        if (adj[u][v] == 1 && !visited[v]) {
            parent[v] = u;
            dfs(v, adj, visited, parent, n);
        }
    }
}

int main() {
    int adj[6][6] = {
        {0, 1, 1, 0, 0, 0},
        {1, 0, 0, 1, 1, 0},
        {1, 0, 0, 0, 1, 1},
        {0, 1, 0, 0, 0, 1},
        {0, 1, 1, 0, 0, 1},
        {0, 0, 1, 1, 1, 0}
    };
    int n = 6;
    int visited[6] = {0};
    int parent[6] = {-1, -1, -1, -1, -1, -1};

    dfs(0, adj, visited, parent, n);
    printf("\n");
    return 0;
}
