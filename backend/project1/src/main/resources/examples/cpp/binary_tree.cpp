#include <iostream>
using namespace std;

struct TreeNode {
    int val;
    TreeNode* left;
    TreeNode* right;
};

void inorder(TreeNode* node) {
    if (node == nullptr) return;
    inorder(node->left);
    cout << node->val << " ";
    inorder(node->right);
}

int main() {
    TreeNode n1{1, nullptr, nullptr};
    TreeNode n3{3, nullptr, nullptr};
    TreeNode n5{5, nullptr, nullptr};
    TreeNode n7{7, nullptr, nullptr};
    TreeNode n2{2, &n1, &n3};
    TreeNode n6{6, &n5, &n7};
    TreeNode n4{4, &n2, &n6};

    TreeNode* root = &n4;
    inorder(root);
    cout << endl;
    return 0;
}
