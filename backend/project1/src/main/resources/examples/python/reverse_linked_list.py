class Node:
    def __init__(self, val):
        self.val = val
        self.next = None

head = Node(10)
head.next = Node(20)
head.next.next = Node(30)
head.next.next.next = Node(40)

prev = None
curr = head
while curr is not None:
    nxt = curr.next
    curr.next = prev
    prev = curr
    curr = nxt

head = prev
out = []
p = head
while p is not None:
    out.append(str(p.val))
    p = p.next
print(" ".join(out))
