import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recipeToPlainText } from '../src/shared/recipeText.ts';

test('copied recipe: Markdown symbols go, lists stay', () => {
  const recipe = `# Two recipes

## 1. Lemon Pasta
**Total time:** 25 minutes
__Serves:__ 2, *quick* *cheap* and _easy_, ***really***

### Ingredients
- 200 g spaghetti
* 1 lemon
  - **zest** and juice

### Method
1. Boil the pasta.
2. Add *all* the lemon.

| Nutrient | Amount |
|:---|---:|
| Calories | 520 kcal |

---

## Shopping list
- [ ] Spaghetti
- [x] Lemon

> Tip: save some **pasta water**.
`;
  assert.equal(
    recipeToPlainText(recipe),
    `Two recipes

1. Lemon Pasta
Total time: 25 minutes
Serves: 2, quick cheap and easy, really

Ingredients
- 200 g spaghetti
* 1 lemon
  - zest and juice

Method
1. Boil the pasta.
2. Add all the lemon.

Nutrient | Amount
Calories | 520 kcal

Shopping list
- Spaghetti
- Lemon

Tip: save some pasta water.`,
  );
});

test('copied recipe: text that only looks like Markdown is left alone', () => {
  const recipe = 'Tin size: 20*30*5 cm\nUse 2 * 3 eggs, or 4 * 5\nSee snake_case_name\nBake at 180 - 200 C\n#1 tip: rest it\nHalf | half';
  assert.equal(recipeToPlainText(recipe), recipe);
});
