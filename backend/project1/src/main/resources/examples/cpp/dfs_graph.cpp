#include <iostream>
#include <vector>
using namespace std;

void dfs(int u, vector<vector<int>>& adj, vector<int>& visited, vector<int>& parent) {
    visited[u] = 1;
    cout << u << " ";
    for (int v = 0; v < (int)adj.size(); v++) {
        if (adj[u][v] == 1 && !visited[v]) {
            parent[v] = u;
            dfs(v, adj, visited, parent);
        }
    }
}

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
    vector<int> parent(n, -1);

    dfs(0, adj, visited, parent);
    cout << endl;
    return 0;
}
