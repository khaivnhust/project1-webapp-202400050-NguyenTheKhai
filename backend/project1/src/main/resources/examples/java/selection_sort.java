public class Main {
    public static void main(String[] args) {
        int[] arr = {29, 10, 14, 37, 13, 25};
        int n = arr.length;
        for (int i = 0; i < n - 1; i++) {
            int minIdx = i;
            for (int j = i + 1; j < n; j++) {
                if (arr[j] < arr[minIdx]) {
                    minIdx = j;
                }
            }
            if (minIdx != i) {
                int temp = arr[i];
                arr[i] = arr[minIdx];
                arr[minIdx] = temp;
            }
        }
        for (int x : arr) {
            System.out.print(x + " ");
        }
        System.out.println();
    }
}
