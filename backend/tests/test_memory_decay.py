from app.algorithms.memory_decay import MemoryDecayModel


def test_retention_decreases_over_time():
    memory = MemoryDecayModel(stability=72)
    assert memory.calculate_retention(0) == 1.0
    assert memory.calculate_retention(72) < memory.calculate_retention(0)
