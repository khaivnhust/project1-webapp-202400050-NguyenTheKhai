public class Main {
    static int fib(int n) {
        if (n <= 1) {
            return n;
        }
        int a = fib(n - 1);
        int b = fib(n - 2);
        return a + b;
    }

    public static void main(String[] args) {
        int n = 5;
        int result = fib(n);
        System.out.println("fib(" + n + ") = " + result);
    }
}
