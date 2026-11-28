# ToggleWars-Dropoff_detective
An experimentation and conversion analytics platform that helps businesses identify customer drop-offs and optimise checkout experiences.
# 🔍 DropOff Detective

### Turn lost customers into actionable insights.

**DropOff Detective** is an experimentation-powered conversion intelligence platform that helps businesses understand customer behaviour and discover which checkout experience encourages better engagement.

Built for **Toggle Wars 2026: Flagsmith Experimentation Hackathon**.

## 💡 Problem

E-commerce businesses often lose potential customers during checkout. A complicated checkout experience can discourage users from proceeding with their purchases.

Businesses need a way to test different experiences and make decisions based on measurable user behaviour.

## 🚀 Our Solution

DropOff Detective combines a demo shopping experience with an analytics dashboard.

It allows us to experiment with different checkout designs, track user interactions, and compare the performance of each variation.

## 🧪 Our A/B Experiment

**Experiment Question:**

Does a step-by-step checkout experience encourage more users to continue compared with a traditional single-page checkout?

We will use Flagsmith Experimentation to assign visitors to two variations.

| Variation A | Variation B |
|---|---|
| Traditional single-page checkout | Guided step-by-step checkout |
| All form fields on one page | Form fields divided into steps |
| Single Continue action | Continue action at each step |

### Metrics

**Primary Metric:** Checkout Continue Click Rate

**Supporting Events:**
- `checkout_started`
- `checkout_continue_clicked`
- `checkout_completed`

The primary metric will help us compare how often visitors proceed after being exposed to each checkout variation.

## ⚙️ How It Works

1. A visitor opens the demo store.
2. Flagsmith assigns the visitor to an experiment variation.
3. The visitor interacts with the assigned checkout experience.
4. Our application records the relevant interaction events.
5. Experimentation results help us compare the two variations.
6. The dashboard presents the experiment insights.

## ✨ Planned Features

- Interactive demo shopping experience.
- Two checkout variations.
- Flagsmith-powered feature flags and experimentation.
- Checkout interaction tracking.
- Conversion analytics dashboard.
- Experiment performance comparison.
- Simulated traffic for testing and demonstration.

**Note:** Simulated traffic will be clearly identified and separated from real visitor activity.

## 🛠️ Tech Stack

- HTML
- CSS
- JavaScript
- Flagsmith Experimentation
- Chart.js
- Git & GitHub
- Vercel

## 👥 Team

**Pixel Pioneers**
Mahi jain
Adarsh Gaurav

## 🎯 Our Goal

To demonstrate how experimentation and measurable user behaviour can help businesses improve checkout experiences and make better product decisions.

---

**DropOff Detective | Built by Pixel Pioneers**
