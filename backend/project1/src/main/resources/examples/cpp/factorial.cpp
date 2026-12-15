#include <iostream>
using namespace std;

int factorial(int n) {
    if (n <= 1) {
        return 1;
    }
    int sub = factorial(n - 1);
    int ans = n * sub;
    return ans;
}

int main() {
    int n = 5;
    int result = factorial(n);
    cout << n << "! = " << result << endl;
    return 0;
}
