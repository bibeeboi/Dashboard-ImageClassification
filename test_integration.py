# Integration Testing Script
# This script tests the integration between frontend and backend

import httpx
import sys
from pathlib import Path

BACKEND_URL = "http://localhost:8000/api/v1"

def test_health():
    """Test health endpoint"""
    try:
        response = httpx.get(f"{BACKEND_URL}/health", timeout=5.0)
        if response.status_code == 200:
            data = response.json()
            print("✓ Health check passed")
            print(f"  Status: {data['data']['status']}")
            print(f"  Models: {data['data']['total_models']}")
            return True
        else:
            print(f"✗ Health check failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"✗ Health check error: {e}")
        return False

def test_experiments():
    """Test experiments endpoint"""
    try:
        response = httpx.get(f"{BACKEND_URL}/experiments", timeout=5.0)
        if response.status_code == 200:
            data = response.json()
            count = data['data']['total']
            print(f"✓ Experiments endpoint passed")
            print(f"  Total experiments: {count}")
            return True
        else:
            print(f"✗ Experiments endpoint failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"✗ Experiments endpoint error: {e}")
        return False

def test_experiment_detail():
    """Test experiment detail endpoint"""
    try:
        response = httpx.get(f"{BACKEND_URL}/experiments/cnn_original", timeout=5.0)
        if response.status_code == 200:
            data = response.json()
            exp_id = data['data']['experiment_id']
            print(f"✓ Experiment detail endpoint passed")
            print(f"  Experiment: {exp_id}")
            return True
        else:
            print(f"✗ Experiment detail endpoint failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"✗ Experiment detail endpoint error: {e}")
        return False

def test_comparison():
    """Test comparison endpoint"""
    try:
        response = httpx.post(
            f"{BACKEND_URL}/experiments/compare",
            json={"experiment_ids": ["cnn_original", "resnet_original"]},
            timeout=5.0
        )
        if response.status_code == 200:
            data = response.json()
            count = len(data['data'])
            print(f"✓ Comparison endpoint passed")
            print(f"  Compared {count} experiments")
            return True
        else:
            print(f"✗ Comparison endpoint failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"✗ Comparison endpoint error: {e}")
        return False

def test_history():
    """Test history endpoint"""
    try:
        response = httpx.get(f"{BACKEND_URL}/predictions", timeout=5.0, follow_redirects=True)
        if response.status_code == 200:
            data = response.json()
            count = data['data']['total']
            print(f"✓ History endpoint passed")
            print(f"  Total predictions: {count}")
            return True
        else:
            print(f"✗ History endpoint failed: {response.status_code}")
            return False
    except Exception as e:
        print(f"✗ History endpoint error: {e}")
        return False

def main():
    print("=" * 60)
    print("ML Dashboard - Integration Testing")
    print("=" * 60)
    print()
    
    results = []
    
    print("Testing Backend API Endpoints:")
    print("-" * 60)
    results.append(test_health())
    results.append(test_experiments())
    results.append(test_experiment_detail())
    results.append(test_comparison())
    results.append(test_history())
    
    print()
    print("=" * 60)
    passed = sum(results)
    total = len(results)
    print(f"Results: {passed}/{total} tests passed")
    
    if passed == total:
        print("✓ All integration tests passed!")
        print("=" * 60)
        return 0
    else:
        print("✗ Some tests failed")
        print("=" * 60)
        return 1

if __name__ == "__main__":
    sys.exit(main())
