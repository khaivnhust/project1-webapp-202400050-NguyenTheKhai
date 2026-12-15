#include <stdio.h>

struct Node {
    int val;
    struct Node* next;
};

int main() {
    struct Node n4 = {40, NULL};
    struct Node n3 = {30, &n4};
    struct Node n2 = {20, &n3};
    struct Node n1 = {10, &n2};

    struct Node* head = &n1;
    struct Node* prev = NULL;
    struct Node* curr = head;

    while (curr != NULL) {
        struct Node* next = curr->next;
        curr->next = prev;
        prev = curr;
        curr = next;
    }
    head = prev;

    struct Node* p = head;
    while (p != NULL) {
        printf("%d ", p->val);
        p = p->next;
    }
    printf("\n");
    return 0;
}
