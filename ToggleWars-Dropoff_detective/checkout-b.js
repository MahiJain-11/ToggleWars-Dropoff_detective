
const steps = [
    document.getElementById("step1"),
    document.getElementById("step2"),
    document.getElementById("step3")
];

const indicators = [
    document.getElementById("indicator1"),
    document.getElementById("indicator2"),
    document.getElementById("indicator3")
];

const form = document.getElementById("guidedCheckoutForm");

let currentStep = 0;

function showStep(stepNumber) {

    steps.forEach(function(step, index) {
        step.classList.toggle("active", index === stepNumber);
    });

    indicators.forEach(function(indicator, index) {
        indicator.classList.toggle("active", index <= stepNumber);
    });

    currentStep = stepNumber;
}

function validateCurrentStep() {

    const inputs = steps[currentStep].querySelectorAll("input");

    for (const input of inputs) {

        if (!input.checkValidity()) {
            input.reportValidity();
            return false;
        }

    }

    return true;
}

document.getElementById("next1").addEventListener("click", function() {

    if (validateCurrentStep()) {
        showStep(1);
    }

});

document.getElementById("next2").addEventListener("click", function() {

    if (validateCurrentStep()) {
        showStep(2);
    }

});

document.getElementById("back2").addEventListener("click", function() {
    showStep(0);
});

document.getElementById("back3").addEventListener("click", function() {
    showStep(1);
});

form.addEventListener("submit", function(event) {

    event.preventDefault();

    alert("Your demo order has been completed!");

});

showStep(0);
