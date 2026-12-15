#include <iostream>
#include <queue>
#include <vector>
using namespace std;

int main() {
    vector<vector<int>> adj = {
        {0, 1, 1, 0, 0, 0},
        {1, 0, 0, 1, 1, 0},
        {1, 0, 0, 0, 1, 1},
        {0, 1, 0, 0, 0, 1},
        {0, 1, 1, 0, 0, 1},
        {0, 0, 1, 1, 1, 0}
    };
    int n = (int)adj.size();
    vector<int> visited(n, 0);
    vector<int> dist(n, -1);
    vector<int> parent(n, -1);

    queue<int> q;
    visited[0] = 1;
    dist[0] = 0;
    q.push(0);

    while (!q.empty()) {
        int u = q.front();
        q.pop();
        cout << u << " ";
        for (int v = 0; v < n; v++) {
            if (adj[u][v] == 1 && !visited[v]) {
                visited[v] = 1;
                dist[v] = dist[u] + 1;
                parent[v] = u;
                q.push(v);
            }
        }
    }
    cout << endl;
    return 0;
}
