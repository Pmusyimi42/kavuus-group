// KAVUUS GROUP - FRONTEND JAVASCRIPT

// --------------------------------------------------
// 0. HELPERS
// --------------------------------------------------

function uid() {
    if (window.crypto && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
}

// contributions.js may not be loaded on every page (index, login,
// activation), so always fall back to reading localStorage directly.
function loadMembers() {
    if (typeof getRegisteredMembers === 'function') {
        return getRegisteredMembers();
    }
    return JSON.parse(localStorage.getItem('members') || '[]');
}

function saveMembers(members) {
    localStorage.setItem('members', JSON.stringify(members));
}

function loadApplications() {
    return JSON.parse(localStorage.getItem('applications') || '[]');
}

function saveApplications(applications) {
    localStorage.setItem('applications', JSON.stringify(applications));
}

// --------------------------------------------------
// 1. INITIAL DATA
// --------------------------------------------------

const membershipForm = document.querySelector('#membership-form');

let selectedApplicationId = null;

const applications = loadApplications();
const members = loadMembers();

const memberEditForm = document.querySelector('#member-edit-form');
const editPhone = document.querySelector('#edit-phone');
const editEmail = document.querySelector('#edit-email');
const editSupporter = document.querySelector('#edit-supporter');
const editStatus = document.querySelector('#edit-status');
const memberSearch = document.querySelector('#member-search');

// --------------------------------------------------
// 2. PANEL VISIBILITY
// --------------------------------------------------

const applicationReview = document.querySelector('#application-review');
const memberDetails = document.querySelector('#member-details');
const editMemberForm = document.querySelector('#edit-member-form');

if (applicationReview) {
    applicationReview.hidden = true;
    applicationReview.style.display = 'none';
}

if (memberDetails) {
    memberDetails.hidden = true;
    memberDetails.style.display = 'none';
}

if (editMemberForm) {
    editMemberForm.hidden = true;
    editMemberForm.style.display = 'none';
}

// --------------------------------------------------
// 3. MEMBERSHIP APPLICATION FORM
// --------------------------------------------------

if (membershipForm) {
    membershipForm.addEventListener('submit', function(event) {
        event.preventDefault();

        const application = {
            id: uid(),
            fullName: document.querySelector('#full-name').value.trim(),
            phoneNumber: document.querySelector('#phone').value.trim(),
            email: document.querySelector('#email').value.trim(),
            idNumber: document.querySelector('#national-id').value.trim(),
            supportingMember: document.querySelector('#supporting-member').value.trim(),
            declaration: document.querySelector('#declaration').checked,
            status: 'Pending',
            applicationDate: new Date().toISOString()
        };

        applications.push(application);

        saveApplications(applications);

        document.querySelector('#form-message').textContent =
            'Your membership application has been submitted successfully!';

        membershipForm.reset();
    });
}

// --------------------------------------------------
// 4. LEADERSHIP ROLE PERMISSIONS
// --------------------------------------------------

const roleSelector = document.querySelector('#leadership-role');
const chairmanActions = document.querySelector('#chairman-actions');

const paymentVerificationSection = document.querySelector(
    '#payment-verification-section'
);

function updateRolePermissions() {
    if (!roleSelector) return;

    if (chairmanActions) {
        chairmanActions.style.display =
            roleSelector.value === 'chairman' ? 'block' : 'none';
    }

    if (paymentVerificationSection) {
        paymentVerificationSection.style.display =
            roleSelector.value === 'treasurer' ? 'block' : 'none';
    }
}

if (roleSelector) {
    roleSelector.addEventListener('change', updateRolePermissions);
    updateRolePermissions();
}

// --------------------------------------------------
// 5. DISPLAY PENDING APPLICATIONS
// --------------------------------------------------

const applicationList = document.querySelector('#applications-list');

if (applicationList) {
    loadApplications()
        .filter(function(application) {
            return application.status === 'Pending';
        })
        .forEach(function(application) {
            const row = document.createElement('tr');

            row.dataset.applicationId = application.id;

            row.innerHTML = `
                <td></td>
                <td></td>
                <td></td>
                <td>${new Date(application.applicationDate).toLocaleDateString()}</td>
                <td>${application.status}</td>
                <td>
                    <button type="button" class="review-button">Review</button>
                </td>
            `;

            const cells = row.querySelectorAll('td');
            cells[0].textContent = application.fullName;
            cells[1].textContent = application.idNumber;
            cells[2].textContent = application.supportingMember;

            applicationList.appendChild(row);
        });

    applicationList.addEventListener('click', function(event) {
        if (!event.target.classList.contains('review-button')) return;

        const row = event.target.closest('tr');
        const applicationId = row.dataset.applicationId;

        const savedApplications = loadApplications();

        const selectedApplication = savedApplications.find(function(application) {
            return application.id === applicationId;
        });

        if (!selectedApplication) {
            console.error('Application not found.');
            return;
        }

        selectedApplicationId = selectedApplication.id;

        document.querySelector('#review-name').textContent =
            selectedApplication.fullName;

        document.querySelector('#review-phone').textContent =
            selectedApplication.phoneNumber;

        document.querySelector('#review-email').textContent =
            selectedApplication.email;

        document.querySelector('#review-id').textContent =
            selectedApplication.idNumber;

        document.querySelector('#review-supporter').textContent =
            selectedApplication.supportingMember;

        document.querySelector('#review-date').textContent =
            new Date(selectedApplication.applicationDate).toLocaleDateString();

        document.querySelector('#review-status').textContent =
            selectedApplication.status;

        applicationReview.hidden = false;
        applicationReview.style.display = 'block';
    });
}

// --------------------------------------------------
// 6. APPROVE APPLICATION
// --------------------------------------------------

const approveButton = document.querySelector('#approve-application');

if (approveButton) {
    approveButton.addEventListener('click', function() {
        if (!selectedApplicationId) {
            alert('Please select an application first.');
            return;
        }

        if (roleSelector && roleSelector.value !== 'chairman') {
            alert('Only the Chairman can approve applications.');
            return;
        }

        const savedApplications = loadApplications();

        const application = savedApplications.find(function(app) {
            return app.id === selectedApplicationId;
        });

        if (!application || application.status !== 'Pending') {
            alert('Pending application could not be found.');
            return;
        }

        // Derive the next membership number from the HIGHEST existing
        // number so deleted members never cause a collision.
        const currentMembers = loadMembers();

        const maxNumber = currentMembers.reduce(function(max, member) {
            const digits = parseInt(
                String(member.membershipNumber).replace(/\D/g, ''),
                10
            );
            return isNaN(digits) ? max : Math.max(max, digits);
        }, 0);

        const membershipNumber =
            `KVG${String(maxNumber + 1).padStart(3, '0')}`;

        const newMember = {
            membershipNumber: membershipNumber,
            fullName: application.fullName,
            phoneNumber: application.phoneNumber,
            email: application.email,
            idNumber: application.idNumber,
            supportingMember: application.supportingMember,
            dateJoined: new Date().toISOString(),
            status: 'Active',
            accountActivated: false
        };

        currentMembers.push(newMember);

        saveMembers(currentMembers);

        application.status = 'Approved';

        saveApplications(savedApplications);

        document.querySelector('#review-status').textContent = 'Approved';

        const applicationRow = document.querySelector(
            `[data-application-id="${selectedApplicationId}"]`
        );

        if (applicationRow) {
            applicationRow.remove();
        }

        // Create this month's contribution record for the new member
        // immediately instead of waiting for the next page load.
        if (
            typeof createMonthlyRecords === 'function' &&
            typeof saveContributions === 'function'
        ) {
            const now = new Date();
            saveContributions(
                createMonthlyRecords(now.getFullYear(), now.getMonth())
            );
        }

        // Refresh every member-dependent view on the page.
        ['renderMembers', 'renderTotalMembers', 'renderMonthlyContributions',
         'populatePaymentMembers', 'populateDispatchMembers',
         'populateFineMembers', 'renderContributions',
         'updateContributionSummary', 'renderFinancialReports',
         'renderMeetingFines'].forEach(function(fnName) {
            if (typeof window[fnName] === 'function') {
                window[fnName]();
            }
        });

        alert(`Application approved! Membership number: ${membershipNumber}`);

        selectedApplicationId = null;
        applicationReview.hidden = true;
    });
}

// --------------------------------------------------
// 7. REJECT APPLICATION
// --------------------------------------------------

const rejectButton = document.querySelector('#reject-application');

if (rejectButton) {
    rejectButton.addEventListener('click', function() {
        if (!selectedApplicationId) {
            alert('Please select an application first.');
            return;
        }

        const savedApplications = loadApplications();

        const application = savedApplications.find(function(app) {
            return app.id === selectedApplicationId;
        });

        if (!application || application.status !== 'Pending') {
            alert('Pending application could not be found.');
            return;
        }

        application.status = 'Rejected';

        saveApplications(savedApplications);

        document.querySelector('#review-status').textContent = 'Rejected';

        const applicationRow = document.querySelector(
            `[data-application-id="${selectedApplicationId}"]`
        );

        if (applicationRow) {
            applicationRow.remove();
        }

        renderRejectedApplications();

        alert('Application rejected successfully!');

        selectedApplicationId = null;
    });
}

// --------------------------------------------------
// 8. DISPLAY REJECTED APPLICATIONS
// --------------------------------------------------

function renderRejectedApplications() {
    const rejectedApplicationsList = document.querySelector(
        '#rejected-applications-list'
    );

    if (!rejectedApplicationsList) return;

    rejectedApplicationsList.innerHTML = '';

    const rejectedApplications = loadApplications().filter(function(application) {
        return application.status === 'Rejected';
    });

    rejectedApplications.forEach(function(application) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td></td>
            <td></td>
            <td></td>
            <td>${new Date(application.applicationDate).toLocaleDateString()}</td>
            <td>${application.status}</td>
        `;

        const cells = row.querySelectorAll('td');
        cells[0].textContent = application.fullName;
        cells[1].textContent = application.idNumber;
        cells[2].textContent = application.supportingMember;

        rejectedApplicationsList.appendChild(row);
    });
}

renderRejectedApplications();

// --------------------------------------------------
// 9. REGISTERED MEMBERS
// --------------------------------------------------

const membersList = document.querySelector('#members-list');

function getMemberTotalContributions(membershipNumber) {
    const contributions = typeof getContributions === 'function'
        ? getContributions()
        : JSON.parse(localStorage.getItem('contributions') || '[]');

    return contributions
        .filter(function(contribution) {
            return contribution.membershipNumber === membershipNumber;
        })
        .reduce(function(total, contribution) {
            return total + Number(contribution.amountPaid || 0);
        }, 0);
}

function renderMembers(memberList) {
    if (!membersList) return;

    if (!memberList) {
        memberList = loadMembers();
    }

    membersList.innerHTML = '';

    memberList.forEach(function(member) {
        const row = document.createElement('tr');

        row.dataset.membershipNumber = member.membershipNumber;

        const totalContributions = getMemberTotalContributions(
            member.membershipNumber
        );

        row.innerHTML = `
            <td>${member.membershipNumber}</td>
            <td></td>
            <td>${new Date(member.dateJoined).toLocaleDateString()}</td>
            <td>KSh ${totalContributions.toLocaleString()}</td>
            <td>${member.status}</td>
            <td>
                <button type="button" class="view-member-button">View</button>
                <button type="button" class="edit-member-button">Edit</button>
            </td>
        `;

        row.querySelectorAll('td')[1].textContent = member.fullName;

        membersList.appendChild(row);
    });
}

renderMembers();

if (memberSearch) {
    memberSearch.addEventListener('input', function() {
        const searchValue = memberSearch.value.toLowerCase();

        const filteredMembers = loadMembers().filter(function(member) {
            return (
                (member.fullName || '').toLowerCase().includes(searchValue) ||
                (member.membershipNumber || '').toLowerCase().includes(searchValue) ||
                (member.phoneNumber || '').includes(searchValue)
            );
        });

        renderMembers(filteredMembers);
    });
}

// --------------------------------------------------
// 10. VIEW AND EDIT MEMBER
// --------------------------------------------------

if (membersList) {
    membersList.addEventListener('click', function(event) {
        const row = event.target.closest('tr');

        if (!row) return;

        const membershipNumber = row.dataset.membershipNumber;

        const allMembers = loadMembers();

        const selectedMember = allMembers.find(function(member) {
            return member.membershipNumber === membershipNumber;
        });

        if (!selectedMember) return;

        // VIEW MEMBER DETAILS
        if (event.target.classList.contains('view-member-button')) {
            document.querySelector('#detail-number').textContent =
                selectedMember.membershipNumber;

            document.querySelector('#detail-name').textContent =
                selectedMember.fullName;

            document.querySelector('#detail-phone').textContent =
                selectedMember.phoneNumber;

            document.querySelector('#detail-email').textContent =
                selectedMember.email;

            document.querySelector('#detail-id').textContent =
                selectedMember.idNumber;

            document.querySelector('#detail-supporter').textContent =
                selectedMember.supportingMember;

            document.querySelector('#detail-date').textContent =
                new Date(selectedMember.dateJoined).toLocaleDateString();

            document.querySelector('#detail-status').textContent =
                selectedMember.status;

            memberDetails.hidden = false;
            memberDetails.style.display = 'block';
        }

        // EDIT MEMBER DETAILS
        if (event.target.classList.contains('edit-member-button')) {
            editPhone.value = selectedMember.phoneNumber;
            editEmail.value = selectedMember.email;
            editSupporter.value = selectedMember.supportingMember;
            editStatus.value = selectedMember.status;

            memberEditForm.onsubmit = function(event) {
                event.preventDefault();

                selectedMember.phoneNumber = editPhone.value;
                selectedMember.email = editEmail.value;
                selectedMember.supportingMember = editSupporter.value;
                selectedMember.status = editStatus.value;

                saveMembers(allMembers);

                renderMembers();

                editMemberForm.hidden = true;
            };

            editMemberForm.hidden = false;
            editMemberForm.style.display = 'block';
        }
    });
}

// --------------------------------------------------
// 11. MEMBER PROFILE + WELCOME NAME
// --------------------------------------------------

const profileDetails = document.querySelector('#profile-details');
const editProfileButton = document.querySelector('#edit-profile-button');
const editProfileForm = document.querySelector('#edit-profile-form');
const cancelProfileEdit = document.querySelector('#cancel-profile-edit');
const profileMessage = document.querySelector('#profile-message');

function renderProfileDetails(currentMember) {
    profileDetails.innerHTML = '';

    const fields = [
        ['Full Name', currentMember.fullName],
        ['Membership Number', currentMember.membershipNumber],
        ['Membership Status', currentMember.status],
        ['Joining Date', new Date(currentMember.dateJoined).toLocaleDateString()],
        ['Phone Number', currentMember.phoneNumber || 'Not provided'],
        ['Email', currentMember.email || 'Not provided']
    ];

    fields.forEach(function(pair) {
        const p = document.createElement('p');
        const strong = document.createElement('strong');
        strong.textContent = pair[0] + ': ';
        p.appendChild(strong);
        p.appendChild(document.createTextNode(pair[1]));
        profileDetails.appendChild(p);
    });
}

if (profileDetails && editProfileButton && editProfileForm) {
    const loggedInUser = JSON.parse(localStorage.getItem('loggedInUser'));

    const currentMember = loadMembers().find(function(member) {
        return loggedInUser && member.email === loggedInUser.email;
    });

    if (currentMember) {
        renderProfileDetails(currentMember);

        const welcomeMemberName = document.querySelector('#welcome-member-name');
        if (welcomeMemberName) {
            welcomeMemberName.textContent = currentMember.fullName;
        }

        editProfileForm.addEventListener('submit', function(event) {
            event.preventDefault();

            currentMember.phoneNumber =
                document.querySelector('#profile-phone').value.trim();

            currentMember.email =
                document.querySelector('#profile-email').value.trim();

            saveMembers(loadMembers().map(function(member) {
                return member.membershipNumber === currentMember.membershipNumber
                    ? currentMember
                    : member;
            }));

            // Update the logged-in email if it was changed.
            const updatedUser = JSON.parse(
                localStorage.getItem('loggedInUser')
            );

            updatedUser.email = currentMember.email;

            localStorage.setItem(
                'loggedInUser',
                JSON.stringify(updatedUser)
            );

            renderProfileDetails(currentMember);

            editProfileForm.hidden = true;

            if (profileMessage) {
                profileMessage.textContent = 'Profile updated successfully.';
            }
        });

        if (cancelProfileEdit) {
            cancelProfileEdit.addEventListener('click', function() {
                editProfileForm.hidden = true;

                if (profileMessage) {
                    profileMessage.textContent = '';
                }
            });
        }

        editProfileButton.addEventListener('click', function() {
            document.querySelector('#profile-phone').value =
                currentMember.phoneNumber || '';

            document.querySelector('#profile-email').value =
                currentMember.email || '';

            editProfileForm.hidden = false;
        });
    }
}

// Leadership dashboard welcome name.
(function setLeadershipWelcomeName() {
    const welcomeName = document.querySelector('#welcome-name');
    if (!welcomeName) return;

    const loggedInUser = JSON.parse(localStorage.getItem('loggedInUser'));
    if (!loggedInUser) return;

    const matchedMember = loadMembers().find(function(member) {
        return member.email === loggedInUser.email;
    });

    welcomeName.textContent = matchedMember
        ? matchedMember.fullName
        : 'Leader';
})();

// --------------------------------------------------
// 12. ACCOUNT ACTIVATION
// --------------------------------------------------

const activationForm = document.querySelector('#activation-form');

if (activationForm) {
    activationForm.addEventListener('submit', function(event) {
        event.preventDefault();

        const email = document.querySelector('#email').value.trim();
        const password = document.querySelector('#password').value;
        const confirmPassword =
            document.querySelector('#confirm-password').value;

        const message = document.querySelector('#activation-message');

        if (password.length < 6) {
            message.textContent = 'Password must be at least 6 characters.';
            return;
        }

        if (password !== confirmPassword) {
            message.textContent = 'Passwords do not match.';
            return;
        }

        const savedMembers = loadMembers();

        const registeredMember = savedMembers.find(function(member) {
            return member.email === email;
        });

        if (!registeredMember) {
            message.textContent =
                'No registered member found with this email.';
            return;
        }

        if (
            registeredMember.status === 'Pending' ||
            registeredMember.status === 'Rejected'
        ) {
            message.textContent =
                'Your membership is not approved. You cannot activate your account.';
            return;
        }

        if (registeredMember.accountActivated === true) {
            message.textContent = 'Account already active.';
            return;
        }

        registeredMember.password = password;
        registeredMember.accountActivated = true;

        // FIX: save the array that was actually modified.
        saveMembers(savedMembers);

        message.style.color = '#00695c';
        message.textContent =
            'Account activated successfully! Redirecting to login...';

        setTimeout(function() {
            window.location.href = 'login.html';
        }, 1200);
    });
}

// --------------------------------------------------
// 13. LOGIN
// --------------------------------------------------

const loginForm = document.querySelector('#login-form');

if (loginForm) {
    loginForm.addEventListener('submit', function(event) {
        event.preventDefault();

        const email = document.querySelector('#email').value.trim();
        const password = document.querySelector('#password').value;
        const loginMessage = document.querySelector('#login-message');

        if (!email || !password) {
            loginMessage.textContent = 'Please enter both email and password.';
            return;
        }

        const users = [
            {
                email: 'member@gmail.com',
                password: 'member123',
                role: 'member'
            },
            {
                email: 'leader@gmail.com',
                password: 'leader123',
                role: 'leadership'
            }
        ];

        const leadershipUser = users.find(function(account) {
            return account.email === email &&
                account.password === password;
        });

        const savedMembers = loadMembers();

        const registeredMember = savedMembers.find(function(member) {
            return member.email === email &&
                member.password === password &&
                member.accountActivated === true &&
                member.status === 'Active';
        });

        const user = leadershipUser || registeredMember;

        if (!user) {
            loginMessage.textContent = 'Invalid email or password.';
            return;
        }

        const role = leadershipUser ? 'leadership' : 'member';

        localStorage.setItem('loggedInUser', JSON.stringify({
            email: user.email,
            role: role
        }));

        if (role === 'member') {
            window.location.href = 'members/dashboard.html';
        } else {
            window.location.href = 'leadership/dashboard.html';
        }
    });
}

// --------------------------------------------------
// 14. LOGOUT
// --------------------------------------------------

const logoutButton = document.querySelector('#logout-button');

if (logoutButton) {
    logoutButton.addEventListener('click', function(event) {
        event.preventDefault();
        localStorage.removeItem('loggedInUser');
        window.location.href = '../login.html';
    });
}

// --------------------------------------------------
// 15. PROTECT DASHBOARD PAGES
// --------------------------------------------------

window.addEventListener('pageshow', function() {
    const loggedInUser = JSON.parse(
        localStorage.getItem('loggedInUser')
    );

    const currentPath = window.location.pathname;

    if (
        currentPath.includes('/members/') &&
        (!loggedInUser || loggedInUser.role !== 'member')
    ) {
        window.location.replace('../login.html');
    }

    if (
        currentPath.includes('/leadership/') &&
        (!loggedInUser || loggedInUser.role !== 'leadership')
    ) {
        window.location.replace('../login.html');
    }
});

// --------------------------------------------------
// 16. MEMBER FINANCIAL STATEMENTS
// --------------------------------------------------

const currentLoggedInUser = JSON.parse(
    localStorage.getItem('loggedInUser')
);

if (
    currentLoggedInUser &&
    currentLoggedInUser.role === 'member'
) {
    const savedMembers = loadMembers();

    const currentMember = savedMembers.find(function(member) {
        return member.email === currentLoggedInUser.email;
    });

    if (currentMember) {

        const contributions = JSON.parse(
            localStorage.getItem('contributions')
        ) || [];

        const memberContributions = contributions.filter(function(contribution) {
            return contribution.membershipNumber ===
                currentMember.membershipNumber;
        });

        // TOTAL CONTRIBUTIONS
        const totalMemberContributions = memberContributions.reduce(
            function(total, contribution) {
                return total + Number(contribution.amountPaid || 0);
            }, 0
        );

        const contributionElement = document.querySelector(
            '#statement-total-contributions'
        );

        if (contributionElement) {
            contributionElement.textContent =
                `KSh ${totalMemberContributions.toLocaleString()}`;
        }

        // TOTAL LATE PAYMENT FINES CHARGED
        const totalLatePaymentFines = memberContributions.reduce(
            function(total, contribution) {
                return total + Number(contribution.fines || 0);
            }, 0
        );

        const latePaymentFinesElement = document.querySelector(
            '#late-payment-fines'
        );

        if (latePaymentFinesElement) {
            latePaymentFinesElement.textContent =
                `KSh ${totalLatePaymentFines.toLocaleString()}`;
        }

        // TOTAL FINES PAID
        const totalFinesPaid = memberContributions.reduce(
            function(total, contribution) {
                return total + Number(contribution.finesPaid || 0);
            }, 0
        );

        // OUTSTANDING FINES
        const outstandingFines =
            Math.max(0, totalLatePaymentFines - totalFinesPaid);

        const outstandingFinesElement = document.querySelector(
            '#outstanding-fines'
        );

        if (outstandingFinesElement) {
            outstandingFinesElement.textContent =
                `KSh ${outstandingFines.toLocaleString()}`;
        }

        // DISPATCH RECORDS
        const dispatches = typeof getDispatches === 'function'
            ? getDispatches()
            : JSON.parse(localStorage.getItem('dispatches')) || [];

        const memberDispatches = dispatches.filter(function(dispatch) {
            return (
                dispatch.membershipNumber === currentMember.membershipNumber &&
                dispatch.status === 'Received'
            );
        });

        // TOTAL DISPATCH ADVANCE
        const totalDispatchAdvance = memberDispatches.reduce(
            function(total, dispatch) {
                return total + Number(dispatch.amount || 0);
            }, 0
        );

        const dispatchAdvanceElement = document.querySelector(
            '#dispatch-advance'
        );

        if (dispatchAdvanceElement) {
            dispatchAdvanceElement.textContent =
                `KSh ${totalDispatchAdvance.toLocaleString()}`;
        }

        // ADVANCE REPAID - read from the real advance records
        const advances = typeof getAdvances === 'function'
            ? getAdvances()
            : JSON.parse(localStorage.getItem('advances')) || [];

        const memberAdvances = advances.filter(function(advance) {
            return advance.membershipNumber === currentMember.membershipNumber;
        });

        const advanceRepaid = memberAdvances.reduce(function(total, advance) {
            return total + Number(advance.amountRepaid || 0);
        }, 0);

        const advanceRepaidElement = document.querySelector(
            '#advance-repaid'
        );

        if (advanceRepaidElement) {
            advanceRepaidElement.textContent =
                `KSh ${advanceRepaid.toLocaleString()}`;
        }

        // OUTSTANDING ADVANCE
        const outstandingAdvance = memberAdvances.reduce(function(total, advance) {
            return total + Number(advance.outstandingBalance || 0);
        }, 0);

        const outstandingAdvanceElement = document.querySelector(
            '#outstanding-advance'
        );

        if (outstandingAdvanceElement) {
            outstandingAdvanceElement.textContent =
                `KSh ${outstandingAdvance.toLocaleString()}`;
        }

        // TOTAL OUTSTANDING OBLIGATIONS
        const meetingFines = JSON.parse(
            localStorage.getItem('meetingFines')
        ) || [];

        const outstandingMeetingFines = meetingFines
            .filter(function(fine) {
                return fine.membershipNumber === currentMember.membershipNumber &&
                    fine.status === 'Unpaid';
            })
            .reduce(function(total, fine) {
                return total + Number(fine.amount || 0);
            }, 0);

        const totalOutstanding =
            outstandingAdvance + outstandingFines + outstandingMeetingFines;

        const totalOutstandingElement = document.querySelector(
            '#total-outstanding'
        );

        if (totalOutstandingElement) {
            totalOutstandingElement.textContent =
                `KSh ${totalOutstanding.toLocaleString()}`;
        }
    }
}

// --------------------------------------------------
// 17. CYCLE MANAGEMENT (UI)
// --------------------------------------------------

const createCycleForm = document.querySelector('#create-cycle-form');

if (createCycleForm) {
    createCycleForm.addEventListener('submit', function(event) {
        event.preventDefault();

        const durationMonths = Number(
            document.querySelector('#cycle-duration').value
        );

        const newCycle = createCycle(durationMonths);

        const message = document.querySelector('#cycle-message');

        if (!newCycle) {
            message.textContent =
                'Unable to create cycle. An active cycle may already exist.';
            return;
        }

        message.textContent =
            `Cycle ${newCycle.cycleNumber} created successfully.`;
        displayActiveCycle();
        createCycleForm.reset();
    });

    function displayActiveCycle() {
        const activeCycle = getActiveCycle();

        const cycleDetails = document.querySelector('#active-cycle-details');

        if (!cycleDetails) return;

        if (!activeCycle) {
            cycleDetails.textContent = 'No active cycle.';
            return;
        }

        cycleDetails.textContent =
            `Cycle ${activeCycle.cycleNumber} | ` +
            `Started: ${activeCycle.startDate} | ` +
            `Duration: ${activeCycle.durationMonths} months | ` +
            `Status: ${activeCycle.status}`;
    }

    function displayCycleHistory() {
        const cycles = getCycles();

        const historyContainer = document.querySelector('#cycle-history');

        if (!historyContainer) return;

        const completedCycles = cycles.filter(function(cycle) {
            return cycle.status === 'Completed';
        });

        if (completedCycles.length === 0) {
            historyContainer.innerHTML = '<p>No previous cycles.</p>';
            return;
        }

        historyContainer.innerHTML = '';

        completedCycles.forEach(function(cycle) {
            const cycleCard = document.createElement('div');

            cycleCard.classList.add('cycle-history-card');

            cycleCard.innerHTML = `
                <h5>Cycle ${cycle.cycleNumber}</h5>
                <p>Started: ${cycle.startDate}</p>
                <p>Duration: ${cycle.durationMonths} months</p>
                <p>Completed: ${cycle.completedDate || 'Not recorded'}</p>
            `;

            historyContainer.appendChild(cycleCard);
        });
    }

    function displayCycleParticipants() {
        const activeCycle = getActiveCycle();

        const participantsContainer = document.querySelector(
            '#cycle-participants'
        );

        if (!participantsContainer) return;

        if (!activeCycle) {
            participantsContainer.textContent = 'No active cycle.';
            return;
        }

        const participants = getCycleParticipants().filter(function(participant) {
            return participant.cycleNumber === activeCycle.cycleNumber;
        });

        if (participants.length === 0) {
            participantsContainer.textContent = 'No participants enrolled yet.';
            return;
        }

        participantsContainer.innerHTML = '';

        participants.forEach(function(participant) {
            const participantCard = document.createElement('div');

            participantCard.classList.add('participant-card');

            participantCard.textContent =
                `${participant.memberName} (${participant.membershipNumber}) | ` +
                `Participation: ${participant.participationStatus} | ` +
                `Dispatch eligibility: ${participant.dispatchEligibility} | ` +
                `Priority: ${participant.priorityCategory} | ` +
                `Dispatch: ${participant.dispatchStatus}`;

            participantsContainer.appendChild(participantCard);
        });
    }

    // expose for the enrol-form handler below
    window.displayCycleParticipantsGlobal = displayCycleParticipants;

    const completeCycleButton = document.querySelector(
        '#complete-cycle-button'
    );

    if (completeCycleButton) {
        completeCycleButton.addEventListener('click', function() {
            const activeCycle = getActiveCycle();

            const message = document.querySelector('#complete-cycle-message');

            if (!activeCycle) {
                message.textContent = 'There is no active cycle.';
                return;
            }

            const success = completeCycle(activeCycle.cycleNumber);

            if (!success) {
                message.textContent =
                    'Cannot complete cycle. Check that all dispatches have been received.';
                return;
            }

            message.textContent = 'Cycle completed successfully.';

            displayActiveCycle();
        });
    }

    displayActiveCycle();
    displayCycleHistory();
    displayCycleParticipants();
}

const enrollMemberForm = document.querySelector('#enroll-member-form');

if (enrollMemberForm) {
    enrollMemberForm.addEventListener('submit', function(event) {
        event.preventDefault();

        const membershipNumber = document.querySelector(
            '#participant-member'
        ).value;

        const member = loadMembers().find(function(member) {
            return member.membershipNumber === membershipNumber;
        });

        const activeCycle = getActiveCycle();

        const message = document.querySelector('#enrollment-message');

        if (!member) {
            message.textContent = 'Please select a valid member.';
            return;
        }

        if (!activeCycle) {
            message.textContent = 'There is no active cycle.';
            return;
        }

        const success = enrollMemberInCycle(
            member,
            activeCycle.cycleNumber,
            'Normal'
        );

        if (!success) {
            message.textContent =
                'Unable to enrol member. Check eligibility or existing enrolment.';
            return;
        }

        message.textContent = `${member.fullName} enrolled successfully.`;

        enrollMemberForm.reset();

        displayCycleParticipants();
    });

    function displayCycleParticipants() {
        if (typeof window.displayCycleParticipantsGlobal === 'function') {
            window.displayCycleParticipantsGlobal();
        }
    }
}

const participantSelect = document.querySelector('#participant-member');

if (participantSelect) {
    loadMembers()
        .filter(function(member) {
            return member.status === 'Active';
        })
        .forEach(function(member) {
            const option = document.createElement('option');

            option.value = member.membershipNumber;
            option.textContent =
                `${member.fullName} (${member.membershipNumber})`;

            participantSelect.appendChild(option);
        });
}

// --------------------------------------------------
// 18. ANNOUNCEMENTS (leadership publish form)
// --------------------------------------------------

const announcementForm = document.querySelector('#announcement-form');

if (announcementForm) {
    announcementForm.addEventListener('submit', function(event) {
        event.preventDefault();

        const announcements = JSON.parse(
            localStorage.getItem('announcements')
        ) || [];

        const announcement = {
            id: uid(),
            title: document.querySelector('#announcement-title').value.trim(),
            message: document.querySelector('#announcement-message').value.trim(),
            date: new Date().toISOString(),
            postedBy: 'Leadership'
        };

        announcements.push(announcement);

        localStorage.setItem('announcements', JSON.stringify(announcements));

        announcementForm.reset();

        const messageElement = document.querySelector('#announcement-publish-message');
        if (messageElement) {
            messageElement.textContent = 'Announcement published successfully.';
        }

        if (typeof renderAnnouncements === 'function') {
            renderAnnouncements('#announcements-list-leadership');
        }
    });
}