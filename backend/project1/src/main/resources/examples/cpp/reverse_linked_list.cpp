#include <iostream>
using namespace std;

struct Node {
    int val;
    Node* next;
};

int main() {
    Node n4{40, nullptr};
    Node n3{30, &n4};
    Node n2{20, &n3};
    Node n1{10, &n2};

    Node* head = &n1;
    Node* prev = nullptr;
    Node* curr = head;

    while (curr != nullptr) {
        Node* next = curr->next;
        curr->next = prev;
        prev = curr;
        curr = next;
    }
    head = prev;

    Node* p = head;
    while (p != nullptr) {
        cout << p->val << " ";
        p = p->next;
    }
    cout << endl;
    return 0;
}
