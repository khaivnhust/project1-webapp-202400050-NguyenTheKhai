#include <stdio.h>

int isSafe(int board[4][4], int row, int col, int n) {
    for (int i = 0; i < row; i++) {
        if (board[i][col] == 1) return 0;
    }
    for (int i = row - 1, j = col - 1; i >= 0 && j >= 0; i--, j--) {
        if (board[i][j] == 1) return 0;
    }
    for (int i = row - 1, j = col + 1; i >= 0 && j < n; i--, j++) {
        if (board[i][j] == 1) return 0;
    }
    return 1;
}

int solve(int board[4][4], int row, int n) {
    if (row == n) return 1;
    for (int col = 0; col < n; col++) {
        if (isSafe(board, row, col, n)) {
            board[row][col] = 1;
            if (solve(board, row + 1, n)) return 1;
            board[row][col] = 0;
        }
    }
    return 0;
}

int main() {
    int n = 4;
    int board[4][4] = {0};
    int ok = solve(board, 0, n);
    printf("Solved: %d\n", ok);
    return 0;
}
