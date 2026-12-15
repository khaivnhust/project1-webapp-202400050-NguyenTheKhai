def factorial(n):
    if n <= 1:
        return 1
    sub = factorial(n - 1)
    return n * sub

n = 5
result = factorial(n)
print(f"{n}! = {result}")
