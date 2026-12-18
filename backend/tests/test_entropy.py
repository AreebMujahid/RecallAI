from app.algorithms.entropy import EntropyCalculator


def test_entropy_is_maximum_at_half():
    entropy = EntropyCalculator()
    assert entropy.calculate_entropy(0.5) == 1.0


def test_entropy_handles_boundaries():
    entropy = EntropyCalculator()
    assert entropy.calculate_entropy(0) == 0
    assert entropy.calculate_entropy(1) == 0
