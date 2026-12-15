arr = [2, 5, 8, 12, 16, 23, 38, 56, 72, 91]
target = 23
lo = 0
hi = len(arr) - 1
found = -1

while lo <= hi:
    mid = (lo + hi) // 2
    if arr[mid] == target:
        found = mid
        break
    elif arr[mid] < target:
        lo = mid + 1
    else:
        hi = mid - 1

print("Index:", found)
