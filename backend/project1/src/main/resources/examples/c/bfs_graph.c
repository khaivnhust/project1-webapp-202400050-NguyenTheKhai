#include <stdio.h>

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
    int dist[6] = {-1, -1, -1, -1, -1, -1};
    int parent[6] = {-1, -1, -1, -1, -1, -1};

    int queue[16] = {0};
    int front = 0, rear = 0;

    visited[0] = 1;
    dist[0] = 0;
    queue[rear++] = 0;

    while (front < rear) {
        int u = queue[front++];
        printf("%d ", u);
        for (int v = 0; v < n; v++) {
            if (adj[u][v] == 1 && !visited[v]) {
                visited[v] = 1;
                dist[v] = dist[u] + 1;
                parent[v] = u;
                queue[rear++] = v;
            }
        }
    }
    printf("\n");
    return 0;
}
