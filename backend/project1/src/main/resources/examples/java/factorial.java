public class Main {
    static int factorial(int n) {
        if (n <= 1) {
            return 1;
        }
        int sub = factorial(n - 1);
        return n * sub;
    }

    public static void main(String[] args) {
        int n = 5;
        int result = factorial(n);
        System.out.println(n + "! = " + result);
    }
}
