import java.util.*;

public class Main {
    static void dfs(int u, int[][] adj, boolean[] visited, int[] parent) {
        visited[u] = true;
        System.out.print(u + " ");
        for (int v = 0; v < adj.length; v++) {
            if (adj[u][v] == 1 && !visited[v]) {
                parent[v] = u;
                dfs(v, adj, visited, parent);
            }
        }
    }

    public static void main(String[] args) {
        int[][] adj = {
            {0, 1, 1, 0, 0, 0},
            {1, 0, 0, 1, 1, 0},
            {1, 0, 0, 0, 1, 1},
            {0, 1, 0, 0, 0, 1},
            {0, 1, 1, 0, 0, 1},
            {0, 0, 1, 1, 1, 0}
        };
        int n = adj.length;
        boolean[] visited = new boolean[n];
        int[] parent = new int[n];
        Arrays.fill(parent, -1);

        dfs(0, adj, visited, parent);
        System.out.println();
    }
}
