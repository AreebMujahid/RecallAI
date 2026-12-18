import math


class EntropyCalculator:
    def calculate_entropy(self, probability: float) -> float:
        p = min(1.0, max(0.0, probability))
        if p <= 0.0 or p >= 1.0:
            return 0.0
        return -(p * math.log2(p) + (1 - p) * math.log2(1 - p))

    def calculate_concept_uncertainty(self, probability: float) -> float:
        return self.calculate_entropy(probability)
