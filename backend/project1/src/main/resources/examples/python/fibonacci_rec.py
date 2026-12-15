def fib(n):
    if n <= 1:
        return n
    a = fib(n - 1)
    b = fib(n - 2)
    return a + b

n = 5
result = fib(n)
print(f"fib({n}) = {result}")
