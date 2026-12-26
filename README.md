# Burn-in hall

> **Which chargers should stay on test?** Keeping the riskiest 15% on test uses half the places and lets fewer faults out.

A new EV charger runs at full load before it ships, so that early faults show up in the plant and not at a customer. When output grows from lakhs to a million a year, that test needs a lot of space. This project asks which chargers need the long test, and lets you watch the answer in a 3D test hall.

**[Open the hall](https://harshpaswanpro.github.io/burn-in-hall/)**

![A rack of chargers through a thermal camera. Higher shelves glow warmer.](assets/thermal.jpg)

Twenty chargers have run for an hour. Read them with a thermal camera and a meter, keep three on test, and see which bad ones got out.

![The whole hall with 317 of 640 places in use.](assets/hall.jpg)

## Why this problem

Indian makers of chargers for electric two- and three-wheelers are building much larger plants. A longer burn-in catches more early faults, but every extra hour needs more racks, power and space. Cutting the time for everyone saves space and lets more faults out. I wanted to see if the first hour of readings could decide who stays.

## What it found

Average of 60,000 simulated chargers, for a plant making 10 lakh a year:

| Who stays on test | Test places needed | Faulty chargers sent out per 10,000 |
|---|---|---|
| Everyone, 4 hours | 618 | 59 |
| Everyone, about 2 hours | 325 | 101 |
| Everyone 1 hour, then the hottest 15% for 8 hours | 320 | 93 |
| Everyone 1 hour, then the riskiest 15% for 8 hours | 317 | 47 |

- **Keeping only the riskiest on needs about half the places, and fewer faults get out.**
- **The hottest charger is not always the risky one.** Higher shelves are warmer and the hall heats up in the day, so a plain temperature rule does little better than a shorter test for all.
- **It has a weak spot.** If a bad batch has three times more faults that show nothing early, the score sends out 95 per 10,000 against 86 for the four-hour test. The full test should come back for a new design, a new supplier or a bad batch.

![Faulty chargers sent out against test places](assets/places.png)

## How it works

- `src/burnin/model.py` makes the chargers. About 1.6% have a hidden fault: a loose heat path, a weak capacitor, or a fault with no early sign. Each takes its own time to fail on test.
- The score is a logistic regression on case heat, output ripple, shelf and room heat after one hour. It learned from 60,000 older chargers that all had the eight-hour test. It only knows which of those failed on test, as a plant would.
- The cut-off comes from the older chargers too, so nothing is decided with knowledge of the future.
- `web/` runs the same model in the browser, in a 3D test hall made in code with three.js (`racks.js`). A test checks that it matches Python.

```
pip install -e ".[dev]"
python -m burnin       # writes reports/, assets/places.png and web/data.json
pytest -q
npm install && npm run build
```

## Limits

Every charger, fault, temperature and time is made up (`config.yml`). I had no company data, so the numbers compare rules and do not forecast savings. In the model, the same kinds of fault appear in the old and new chargers, which real plants cannot count on. A real trial would keep the full test for everyone at first, and only record what the score would have done. Burn-in does not replace safety tests or certification.

A practice project by Harsh Paswan. Not connected to any company.

**[See all my projects](https://harshpaswanpro.github.io/)** in one room.
