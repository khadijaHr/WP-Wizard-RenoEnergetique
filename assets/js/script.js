// jQuery(document).ready(function ($) {
//     let currentStep = 1;

//     function updateProgressBar() {
//         $('.progress-bar .step').each(function (index) {
//             if (index < currentStep) {
//                 $(this).addClass('completed');
//             } else {
//                 $(this).removeClass('completed');
//             }
//         });
//     }

//     function showStep(step) {
//         $('.wizard-step').hide();
//         $(`.wizard-step[data-step="${step}"]`).show();
//         updateProgressBar();
//     }

//     function validateCurrentStep() {
//         let isValid = true;
//         $(`.wizard-step[data-step="${currentStep}"] input[required], .wizard-step[data-step="${currentStep}"] select[required]`)
//             .each(function () {
//                 if (!this.checkValidity()) {
//                     isValid = false;
//                     $(this).addClass('error'); // Ajoute une classe pour le style
//                 } else {
//                     $(this).removeClass('error'); // Supprime la classe si valide
//                 }
//             });

//         // Vérifie si au moins une case est cochée pour les champs de type checkbox groupés
//         const checkboxes = $(`.wizard-step[data-step="${currentStep}"] input[type="checkbox"][name="options"]`);
//         if (checkboxes.length > 0 && !checkboxes.is(':checked')) {
//             isValid = false;
//             checkboxes.closest('.checkbox-grid').addClass('error'); // Ajoute une classe pour les groupes non valides
//         } else {
//             checkboxes.closest('.checkbox-grid').removeClass('error');
//         }

//         return isValid;
//     }

//     $('.next-btn').on('click', function () {
//         if (validateCurrentStep()) {
//             currentStep++;
//             showStep(currentStep);
//         } else {
//             alert('Veuillez remplir tous les champs obligatoires.');
//         }
//     });

//     $('.prev-btn').on('click', function () {
//         currentStep--;
//         showStep(currentStep);
//     });


//     $('#energyForm').on('submit', function (e) {
//         if (!validateCurrentStep()) {
//             e.preventDefault();
//             alert('Veuillez remplir tous les champs obligatoires avant de soumettre le formulaire.');
//         } else {
//             alert('Formulaire soumis avec succès !');
//         }
//     });
// });

import { processEnergyData } from './wp-api.js'; // Assurez-vous que le chemin est correct
// console.log('processEnergyData:', processEnergyData);

jQuery(document).ready(function ($) {
    const form = document.getElementById('energyForm');
    // if (!form) {
    //     console.error("Le formulaire 'energyForm' est introuvable.");
    //     return; // Arrête le script si le formulaire n'existe pas
    // }
    // const storageKey = "params";
    let currentStep = 1;

    // === Charger les données depuis le localStorage ===
    // const oldParams = localStorage.getItem(storageKey);
    const oldParams = localStorage.getItem("params");

    if (oldParams) {
        const oldData = JSON.parse(oldParams);
        form.surface.value = oldData.surface || '';
        // if (form.surface) form.surface.value = oldData.surface || '';
        form.floorNumber.value = oldData.floorNumber || '';
        form.currentlHeatBill.value = oldData.currentlHeatBill || '';
        form.heatingSystem.value = oldData.heatingSystem || '';
        form.yearlyIncome.value = oldData.yearlyIncome || '';
        form.zipCode.value = oldData.zipCode || '';
        const options = oldData.options || {};

        // Remplir les cases à cocher
        for (const key in options) {
            const checkbox = form.querySelector(`input[name="options"][value="${key}"]`);
            if (checkbox) checkbox.checked = options[key];
        }

        // Factures spécifiques
        form.elecBill && (form.elecBill.value = oldData.elecBill || 0);
        form.gasBill && (form.gasBill.value = oldData.gasBill || 0);
        form.woodBill && (form.woodBill.value = oldData.woodBill || 0);
        form.fuelBill && (form.fuelBill.value = oldData.fuelBill || 0);


        // Récupération des valeurs de factures si elles existent 
        if (document.getElementById('elecBill')) {
            document.getElementById('elecBill').value = oldData.elecBill || 0;
        }
        if (document.getElementById('gasBill')) {
            document.getElementById('gasBill').value = oldData.gasBill || 0;
        }
        if (document.getElementById('woodBill')) {
            document.getElementById('woodBill').value = oldData.woodBill || 0;
        }
        if (document.getElementById('fuelBill')) {
            document.getElementById('fuelBill').value = oldData.fuelBill || 0;
        }
    }

    // === Gestion des étapes et barre de progression ===
    function updateProgressBar() {
        $('.progress-bar .step').each(function (index) {
            if (index < currentStep) {
                $(this).addClass('completed');
            } else {
                $(this).removeClass('completed');
            }
        });
    }

    function showStep(step) {
        $('.wizard-step').hide();
        $(`.wizard-step[data-step="${step}"]`).show();
        updateProgressBar();
    }

    function validateCurrentStep() {
        let isValid = true;
        $(`.wizard-step[data-step="${currentStep}"] input[required], .wizard-step[data-step="${currentStep}"] select[required]`)
            .each(function () {
                if (!this.checkValidity()) {
                    isValid = false;
                    $(this).addClass('error'); // Ajoute une classe pour le style
                } else {
                    $(this).removeClass('error'); // Supprime la classe si valide
                }
            });

        // Vérifie si au moins une case est cochée pour les champs de type checkbox groupés
        const checkboxes = $(`.wizard-step[data-step="${currentStep}"] input[type="checkbox"][name="options"]`);
        if (checkboxes.length > 0 && !checkboxes.is(':checked')) {
            isValid = false;
            checkboxes.closest('.checkbox-grid').addClass('error'); // Ajoute une classe pour les groupes non valides
        } else {
            checkboxes.closest('.checkbox-grid').removeClass('error');
        }

        return isValid;
    }

    $('.next-btn').on('click', function () {
        if (validateCurrentStep()) {
            currentStep++;
            showStep(currentStep);
        } else {
            alert('Veuillez remplir tous les champs obligatoires.');
        }
    });

    $('.prev-btn').on('click', function () {
        currentStep--;
        showStep(currentStep);
    });

    // === Gestion de la soumission du formulaire ===
    $('#energyForm').on('submit', async function (e) {
        e.preventDefault();

        if (!validateCurrentStep()) {
            alert('Veuillez remplir tous les champs obligatoires avant de soumettre le formulaire.');
            return;
        }

        // Collecter les données du formulaire
        const optionsChecked = {};
        form.querySelectorAll('input[name="options"]:checked').forEach(input => {
            optionsChecked[input.value] = true;
        });

        let elecBill = 0, gasBill = 0, woodBill = 0, fuelBill = 0;        
        const currentHeatType = form.currentHeatType.value;
        const currentHeatBill = parseFloat(form.currentlHeatBill.value) || 0;
    
        switch (currentHeatType) {
            case 'elecBill':
                elecBill = currentHeatBill;
                break;
            case 'gasBill':
                gasBill = currentHeatBill;
                break;
            case 'woodBill':
                woodBill = currentHeatBill;
                break;
            case 'fuelBill':
                fuelBill = currentHeatBill;
                break;
        }

        const data = {
            surface: form.surface.value,
            // surface: form.surface?.value,
            floorNumber: form.floorNumber.value,
            // currentlHeatBill: parseFloat(form.currentlHeatBill.value) || 0,
            heatingSystem: form.heatingSystem.value,
            yearlyIncome: form.yearlyIncome.value,
            zipCode: form.zipCode.value,
            elecBill: elecBill,
            gasBill: gasBill,
            woodBill: woodBill,
            fuelBill: fuelBill,
            options: optionsChecked,
            numberOfPersons: form.querySelector('input[name="numberOfPersons"]:checked')?.value || '',
        };

        // Stocker les données dans le localStorage
        // localStorage.setItem(storageKey, JSON.stringify(data));
        localStorage.setItem('params', JSON.stringify(data));

        // Rediriger vers la page de résultats
        window.location.href = "/resultats-simulation";

        const result = processEnergyData(data); // Appel de la fonction importée
        document.getElementById('simulationResult').textContent = JSON.stringify(result, null, 2);
    });

    // === Initialisation de l'interface ===
    showStep(currentStep);
});

// document.querySelectorAll('input[type="radio"]').forEach(radio => {
//     radio.addEventListener('change', (e) => {
//         // Supprime la classe de tous les parents .radio-item
//         document.querySelectorAll('.radio-item').forEach(item => {
//             item.classList.remove('selected');
//         });

//         // Ajoute la classe au parent du bouton radio sélectionné
//         if (radio.checked) {
//             radio.closest('.radio-item').classList.add('selected');
//         }
//     });
// });

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('input[type="radio"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            // Supprime la classe de tous les parents .radio-item
            document.querySelectorAll('.radio-item').forEach(item => {
                item.classList.remove('selected');
            });

            // Ajoute la classe au parent du bouton radio sélectionné
            if (radio.checked) {
                radio.closest('.radio-item').classList.add('selected');
            }
        });
    });
});

document.querySelectorAll('input[type="checkbox"]').forEach(checkbox => {
    checkbox.addEventListener('change', () => {
        const parent = checkbox.closest('.checkbox-item');
        if (checkbox.checked) {
            parent.classList.add('selected'); // Ajoute une classe si la case est cochée
        } else {
            parent.classList.remove('selected'); // Supprime la classe si elle est décochée
        }
    });
});

document.addEventListener("DOMContentLoaded", () => {
    // Pour les boutons radio dans person-card
    document.querySelectorAll(".person-card input[type='radio']").forEach((radio) => {
        radio.addEventListener("change", () => {
            // Supprimer la classe "active" de toutes les cartes
            document.querySelectorAll(".person-card").forEach((card) => {
                card.classList.remove("active");
            });

            // Ajouter la classe "active" au parent du bouton radio sélectionné
            if (radio.checked) {
                radio.closest(".person-card").classList.add("active");
            }
        });
    });

    // Pour les boutons radio dans heat-type-card
    document.querySelectorAll(".heat-type-card input[type='radio']").forEach((radio) => {
        radio.addEventListener("change", () => {
            // Supprimer la classe "active" de toutes les cartes
            document.querySelectorAll(".heat-type-card").forEach((card) => {
                card.classList.remove("active");
            });

            // Ajouter la classe "active" au parent du bouton radio sélectionné
            if (radio.checked) {
                radio.closest(".heat-type-card").classList.add("active");
            }
        });
    });
});
