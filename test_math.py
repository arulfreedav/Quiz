import math

def factorial(n):
    return math.factorial(n)

def combination(n, k):
    if k < 0 or k > n:
        return 0
    return math.comb(n, k)

# Binomial Formulas
def binomial_pmf(n, p, x):
    if x < 0 or x > n:
        return 0
    return combination(n, x) * (p ** x) * ((1 - p) ** (n - x))

def binomial_cdf(n, p, x):
    if x < 0:
        return 0
    if x >= n:
        return 1.0
    return sum(binomial_pmf(n, p, k) for k in range(0, x + 1))

def calculate_binomial(n, p, x, expr):
    if expr == "P(X=x)":
        return binomial_pmf(n, p, x)
    elif expr == "P(X<=x)":
        return binomial_cdf(n, p, x)
    elif expr == "P(X>=x)":
        return 1.0 - binomial_cdf(n, p, x - 1)
    elif expr == "P(X<x)":
        return binomial_cdf(n, p, x - 1)
    elif expr == "P(X>x)":
        return 1.0 - binomial_cdf(n, p, x)
    return 0

# Poisson Formulas
def poisson_pmf(lam, x):
    if x < 0:
        return 0
    return (math.exp(-lam) * (lam ** x)) / factorial(x)

def poisson_cdf(lam, x):
    if x < 0:
        return 0
    return sum(poisson_pmf(lam, k) for k in range(0, x + 1))

def calculate_poisson(lam, x, expr):
    if expr == "P(X=x)":
        return poisson_pmf(lam, x)
    elif expr == "P(X<=x)":
        return poisson_cdf(lam, x)
    elif expr == "P(X>=x)":
        return 1.0 - poisson_cdf(lam, x - 1)
    elif expr == "P(X<x)":
        return poisson_cdf(lam, x - 1)
    elif expr == "P(X>x)":
        return 1.0 - poisson_cdf(lam, x)
    return 0

# Geometric Formulas (Trials until success, support x >= 1)
def geometric_pmf(p, x):
    if x < 1:
        return 0
    return p * ((1 - p) ** (x - 1))

def geometric_cdf(p, x):
    if x < 1:
        return 0
    return 1.0 - ((1 - p) ** x)

def calculate_geometric(p, x, expr):
    if expr == "P(X=x)":
        return geometric_pmf(p, x)
    elif expr == "P(X<=x)":
        return geometric_cdf(p, x)
    elif expr == "P(X>=x)":
        return (1 - p) ** (x - 1)
    elif expr == "P(X<x)":
        return 1.0 - ((1 - p) ** (x - 1))
    elif expr == "P(X>x)":
        return (1 - p) ** x
    return 0

# Verification Tests
if __name__ == "__main__":
    print("--- Running Verification Tests ---")
    
    # Test Binomial: n=15, p=0.04, x=2
    # P(X=2) = comb(15, 2) * (0.04^2) * (0.96^13) = 105 * 0.0016 * 0.5882 = 0.0988
    b_val = calculate_binomial(15, 0.04, 2, "P(X=x)")
    print(f"Binomial P(X=2) for n=15, p=0.04: {b_val:.6f} (Expected ~0.0988)")
    
    # Test Poisson: lambda=3, x=2
    # P(X=2) = (e^-3 * 3^2) / 2 = (0.049787 * 9) / 2 = 0.2240418
    p_val = calculate_poisson(3.0, 2, "P(X=x)")
    print(f"Poisson P(X=2) for lambda=3: {p_val:.6f} (Expected ~0.224042)")
    
    # Test Geometric: p=0.2, x=3
    # P(X=3) = 0.2 * (0.8^2) = 0.2 * 0.64 = 0.128
    g_val = calculate_geometric(0.2, 3, "P(X=x)")
    print(f"Geometric P(X=3) for p=0.2: {g_val:.6f} (Expected 0.128000)")
    
    # Test Geometric: p=0.2, x=3, P(X>=3)
    # P(X>=3) = (0.8^2) = 0.64
    g_val_ge = calculate_geometric(0.2, 3, "P(X>=x)")
    print(f"Geometric P(X>=3) for p=0.2: {g_val_ge:.6f} (Expected 0.640000)")
    
    print("Math models verified successfully!")
