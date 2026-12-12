import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location('integrity', pathlib.Path(__file__).with_name('validate-test-integrity.py'))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
OLD = "import { describe, it, expect } from 'vitest';\nimport { createBoard } from './game';\n\ndescribe('old', () => {\n  it('old test', () => { expect(createBoard()).toHaveLength(20); });\n});\n"
NEW = OLD.replace('{ createBoard }', '{ createBoard, getClearCallout }') + "\ndescribe('new', () => {\n  it('zero', () => { expect(getClearCallout(0)).toBeNull(); });\n  it('four', () => { expect(getClearCallout(4)).toMatchObject({ label: 'TETRIS!', intensity: 4 }); });\n  it('seed', () => { expect(getClearCallout(2, Number.NaN)?.quip).toBeTruthy(); });\n});\n"

class IntegrityTests(unittest.TestCase):
    def test_allowed(self): self.assertTrue(module.validate(OLD, NEW)[0])
    def test_unchanged(self): self.assertTrue(module.validate(OLD, OLD)[0])
    def test_delete(self): self.assertFalse(module.validate(OLD, NEW.replace("  it('old test', () => { expect(createBoard()).toHaveLength(20); });\n", ''))[0])
    def test_assertion(self): self.assertFalse(module.validate(OLD, NEW.replace('toHaveLength(20)', 'toHaveLength(0)'))[0])
    def test_skip(self): self.assertFalse(module.validate(OLD, NEW.replace("it('zero'", "it.skip('zero'"))[0])
    def test_only(self): self.assertFalse(module.validate(OLD, NEW.replace("describe('new'", "describe.only('new'"))[0])
    def test_mock(self): self.assertFalse(module.validate(OLD, NEW + "vi.mock('./game');\n")[0])
    def test_hook(self): self.assertFalse(module.validate(OLD, NEW.replace("it('zero'", "beforeEach(() => {}); it('zero'"))[0])
    def test_removed_import(self): self.assertFalse(module.validate(OLD, NEW.replace('createBoard, getClearCallout', 'getClearCallout'))[0])
    def test_new_import_only(self): self.assertFalse(module.validate(OLD, OLD.replace('{ createBoard }', '{ createBoard, getClearCallout }'))[0])

if __name__ == '__main__': unittest.main()
