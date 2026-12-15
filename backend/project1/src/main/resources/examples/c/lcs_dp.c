#include <stdio.h>
#include <string.h>

int main() {
    char s1[] = "ABCBD";
    char s2[] = "BDCAB";
    int m = 5;
    int n = 5;
    int dp[6][6] = {0};

    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (s1[i - 1] == s2[j - 1]) {
                dp[i][j] = dp[i - 1][j - 1] + 1;
            } else {
                dp[i][j] = dp[i - 1][j] > dp[i][j - 1] ? dp[i - 1][j] : dp[i][j - 1];
            }
        }
    }
    printf("LCS length = %d\n", dp[m][n]);
    return 0;
}
