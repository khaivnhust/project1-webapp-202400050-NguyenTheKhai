#include <iostream>
#include <string>
#include <vector>
using namespace std;

int main() {
    string s1 = "ABCBD";
    string s2 = "BDCAB";
    int m = (int)s1.size();
    int n = (int)s2.size();
    vector<vector<int>> dp(m + 1, vector<int>(n + 1, 0));

    for (int i = 1; i <= m; i++) {
        for (int j = 1; j <= n; j++) {
            if (s1[i - 1] == s2[j - 1]) {
                dp[i][j] = dp[i - 1][j - 1] + 1;
            } else {
                dp[i][j] = dp[i - 1][j] > dp[i][j - 1] ? dp[i - 1][j] : dp[i][j - 1];
            }
        }
    }
    cout << "LCS length = " << dp[m][n] << endl;
    return 0;
}
