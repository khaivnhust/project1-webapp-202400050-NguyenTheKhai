#include <iostream>
using namespace std;

int fib(int n) {
    if (n <= 1) {
        return n;
    }
    int a = fib(n - 1);
    int b = fib(n - 2);
    int ans = a + b;
    return ans;
}

int main() {
    int n = 5;
    int result = fib(n);
    cout << "fib(" << n << ") = " << result << endl;
    return 0;
}
