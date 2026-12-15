#include <stdio.h>

struct TreeNode {
    int val;
    struct TreeNode* left;
    struct TreeNode* right;
};

void inorder(struct TreeNode* node) {
    if (node == NULL) return;
    inorder(node->left);
    printf("%d ", node->val);
    inorder(node->right);
}

int main() {
    struct TreeNode n1 = {1, NULL, NULL};
    struct TreeNode n3 = {3, NULL, NULL};
    struct TreeNode n5 = {5, NULL, NULL};
    struct TreeNode n7 = {7, NULL, NULL};
    struct TreeNode n2 = {2, &n1, &n3};
    struct TreeNode n6 = {6, &n5, &n7};
    struct TreeNode n4 = {4, &n2, &n6};

    struct TreeNode* root = &n4;
    inorder(root);
    printf("\n");
    return 0;
}
