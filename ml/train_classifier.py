import numpy as np
from sklearn.tree import DecisionTreeClassifier
import os

# Set seed for reproducibility
np.random.seed(42)

# Generate synthetic dataset for lunar South Pole terrain classification
# Features: CPR (0.0 to 2.5), DOP (0.0 to 1.0), Slope (0 to 25 deg), Roughness (0.0 to 1.0)
# Classes:
# 0: Dry Regolith (low CPR, high DOP, low-medium slope/roughness)
# 1: Rocky Terrain (low-medium CPR, medium-high DOP, high slope/roughness)
# 2: Subsurface Ice (high CPR > 1.0, low DOP < 0.13, low-medium slope/roughness inside PSRs)

n_samples = 2000

# Feature matrices
cpr = np.random.uniform(0.1, 2.0, n_samples)
dop = np.random.uniform(0.05, 0.95, n_samples)
slope = np.random.uniform(0, 25, n_samples)
roughness = np.random.uniform(0.05, 0.9, n_samples)

y = np.zeros(n_samples, dtype=int)

for i in range(n_samples):
    # Rule 1: High CPR (> 1.0) and Low DOP (< 0.13) indicates potential subsurface ice
    if cpr[i] > 1.0 and dop[i] < 0.13 and slope[i] < 15:
        y[i] = 2  # Subsurface Ice
    # Rule 2: High slope or high roughness indicates rocky terrain
    elif slope[i] > 15 or roughness[i] > 0.5:
        y[i] = 1  # Rocky Terrain
    else:
        y[i] = 0  # Dry Regolith

X = np.column_stack((cpr, dop, slope, roughness))

# Train decision tree classifier
clf = DecisionTreeClassifier(max_depth=4, random_state=42)
clf.fit(X, y)

print("Decision Tree Model trained successfully.")
print(f"Training accuracy: {clf.score(X, y):.4f}")

# Function to export decision tree rules into JavaScript code
def export_tree_to_js(tree, feature_names):
    left = tree.tree_.children_left
    right = tree.tree_.children_right
    threshold = tree.tree_.threshold
    feature = tree.tree_.feature
    value = tree.tree_.value

    def recurse(node, depth):
        indent = "  " * depth
        if left[node] != right[node]:
            name = feature_names[feature[node]]
            thresh = threshold[node]
            js_code = f"{indent}if ({name} <= {thresh:.4f}) {{\n"
            js_code += recurse(left[node], depth + 1)
            js_code += f"{indent}}} else {{\n"
            js_code += recurse(right[node], depth + 1)
            js_code += f"{indent}}}\n"
            return js_code
        else:
            # Leaf node - return probabilities/class distribution
            class_counts = value[node][0]
            total = sum(class_counts)
            probs = [round(c / total, 3) for c in class_counts]
            # Classes are: 0: Regolith, 1: Rock, 2: Ice
            return f"{indent}return {{ regolith: {probs[0]}, rock: {probs[1]}, ice: {probs[2]} }};\n"

    return recurse(0, 1)

feature_names = ["cpr", "dop", "slope", "roughness"]
js_rules = export_tree_to_js(clf, feature_names)

print("\nExported JavaScript Decision Logic:")
print(js_rules)

# Write output to js_model.txt inside ml folder for reference
os.makedirs("ml", exist_ok=True)
with open("ml/js_model.txt", "w") as f:
    f.write(js_rules)

print("\nJS rules saved to ml/js_model.txt")
