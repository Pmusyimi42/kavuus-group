const MONTHLY_CONTRIBUTION = 2000;
const LATE_FINE = 100;
const PAYMENT_DEADLINE = 5;
const contributionsTable = document.querySelector('#contributions-list');
function generateMonthlyContributions(members, year, monthIndex) {
    const contributions = [];

    members.forEach(function(member) {
        const record = {
            membershipNumber: member.membershipNumber,
            memberName: member.fullName,
            month: new Date(year, monthIndex).toLocaleString('en', {
                month: 'long',
                year: 'numeric'
            }),
            amountDue: MONTHLY_CONTRIBUTION,
            amountPaid: 0,
            balance: MONTHLY_CONTRIBUTION,
            fines: 0,
            paymentStatus: 'Not Paid',
            lastFineApplied: null,
            year: year,
            monthIndex: monthIndex,
        };

        contributions.push(record);
    });

    return contributions;
}

function getRegisteredMembers() {
    return JSON.parse(localStorage.getItem('members')) || [];
}

function createMonthlyRecords(year, monthIndex) {
    const members = getRegisteredMembers();

    const contributions = generateMonthlyContributions(
        members,
        year,
        monthIndex
    );

    return contributions;
}

function saveContributions(newContributions) {
    const existingContributions = JSON.parse(
        localStorage.getItem('contributions')
    ) || [];

    newContributions.forEach(function(newRecord) {
        const alreadyExists = existingContributions.some(function(record) {
            return (
                record.membershipNumber === newRecord.membershipNumber &&
                record.month === newRecord.month
            );
        });

        if (!alreadyExists) {
            existingContributions.push(newRecord);
        }
    });

    localStorage.setItem(
        'contributions',
        JSON.stringify(existingContributions)
    );
}

function getContributions() {
    return JSON.parse(
        localStorage.getItem('contributions')
    ) || [];
}

function getDispatches() {
    return JSON.parse(
        localStorage.getItem('dispatches')
    ) || [];
}

function saveDispatches(dispatches) {
    localStorage.setItem(
        'dispatches',
        JSON.stringify(dispatches)
    );
}

function addDispatch(member, scheduledDate, cycleNumber) {
    const dispatches = getDispatches();

    const alreadyExists = dispatches.some(function(dispatch) {
        return (
            dispatch.membershipNumber === member.membershipNumber &&
            dispatch.scheduledDate === scheduledDate
        );
    });

    if (alreadyExists) {
        return false;
    }

    const newDispatch = {
        membershipNumber: member.membershipNumber,
        memberName: member.fullName,
        scheduledDate: scheduledDate,
        cycleNumber: cycleNumber,
        amount: 80000,
        status: 'Upcoming',
        actualDateReceived: null
    };

    dispatches.push(newDispatch);

    saveDispatches(dispatches);
    return true;
}

function markDispatchAsReceived(membershipNumber, scheduledDate, receivedDate) {
    const dispatches = getDispatches();

    const dispatch = dispatches.find(function(item) {
        return (
            item.membershipNumber === membershipNumber &&
            item.scheduledDate === scheduledDate
        );
    });

    // Confirm that the dispatch exists and is still upcoming.
    if (!dispatch || dispatch.status !== 'Upcoming') {
        return false;
    }

    const members = getRegisteredMembers();

    const member = members.find(function(item) {
        return item.membershipNumber === membershipNumber;
    });

    if (!member || !isEligibleForAdvance(member, dispatch.cycleNumber)) {
        return false;
    }

    const advances = getAdvances();

    // Check whether the member has an outstanding advance.
    const existingOutstandingAdvance = advances.find(function(advance) {
        return (
            advance.membershipNumber === membershipNumber &&
            Number(advance.outstandingBalance) > 0
        );
    });

    if (existingOutstandingAdvance) {
        return false;
    }

    const memberCredits = JSON.parse(
        localStorage.getItem('memberCredits')
    ) || [];

    // Calculate the member's total available credits.
    const availableCredit = memberCredits
        .filter(function(credit) {
            return credit.membershipNumber === membershipNumber;
        })
        .reduce(function(total, credit) {
            return total + Math.max(0, Number(credit.amount) || 0);
        }, 0);

    const grossAllocation = Number(dispatch.grossAllocation) || 80000;

    const creditApplied = Math.min(
        availableCredit,
        grossAllocation
    );

    const netAdvance = grossAllocation - creditApplied;

    // Deduct the credits applied to this dispatch.
    let creditToConsume = creditApplied;

    const updatedCredits = memberCredits.map(function(credit) {
        if (
            credit.membershipNumber !== membershipNumber ||
            creditToConsume <= 0
        ) {
            return credit;
        }

        const creditAmount = Math.max(
            0,
            Number(credit.amount) || 0
        );

        const amountToConsume = Math.min(
            creditAmount,
            creditToConsume
        );

        creditToConsume -= amountToConsume;

        return {
            ...credit,
            amount: creditAmount - amountToConsume
        };
    }).filter(function(credit) {
        return Number(credit.amount) > 0;
    });

    // Create the member's advance record.
    const newAdvance = {
        membershipNumber: membershipNumber,
        memberName: dispatch.memberName,
        cycleNumber: dispatch.cycleNumber ?? null,
        grossAllocation: grossAllocation,
        creditApplied: creditApplied,
        originalAdvance: netAdvance,
        amountRepaid: 0,
        outstandingBalance: netAdvance,
        repaymentStatus: netAdvance === 0
            ? 'Fully Repaid'
            : 'Not Started',
        dateIssued: receivedDate
    };

    advances.push(newAdvance);

    // Update the dispatch record.
    dispatch.grossAllocation = grossAllocation;
    dispatch.creditApplied = creditApplied;
    dispatch.amount = netAdvance;
    dispatch.status = 'Received';
    dispatch.actualDateReceived = receivedDate;

    // Save all changes.
    saveAdvances(advances);
    saveDispatches(dispatches);

    localStorage.setItem(
        'memberCredits',
        JSON.stringify(updatedCredits)
    );

    return true;
}


function renderDispatches() {
    const dispatchTable = document.querySelector('#dispatch-list');

    if (!dispatchTable) return;

    const dispatches = getDispatches();

    dispatchTable.innerHTML = '';

    if (dispatches.length === 0) {
        dispatchTable.innerHTML = `
            <tr>
                <td colspan="7">No dispatch records found.</td>
            </tr>
        `;
        return;
    }

    dispatches.forEach(function(dispatch) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${dispatch.membershipNumber}</td>
            <td>${dispatch.memberName}</td>
            <td>${dispatch.scheduledDate}</td>
            <td>KSh ${dispatch.amount.toLocaleString()}</td>
            <td>${dispatch.status}</td>
            <td>${dispatch.actualDateReceived || '--'}</td>
            <td>
                ${dispatch.status === 'Upcoming'
                    ? `<button class="receive-dispatch-button"
                        data-membership-number="${dispatch.membershipNumber}"
                        data-scheduled-date="${dispatch.scheduledDate}">
                        Mark Received
                    </button>`
                    : 'Completed'}
            </td>
        `;

        dispatchTable.appendChild(row);
    });
}

function populateDispatchMembers() {
    const memberSelect = document.querySelector('#dispatch-member');

    if (!memberSelect) return;

    const members = getRegisteredMembers();

    members.forEach(function(member) {
        const option = document.createElement('option');

        option.value = member.membershipNumber;
        option.textContent = `${member.fullName} (${member.membershipNumber})`;

        memberSelect.appendChild(option);
    });
}

function handleDispatchForm() {
    const dispatchForm = document.querySelector('#dispatch-form');

    if (!dispatchForm) return;

    dispatchForm.addEventListener('submit', function(event) {
        event.preventDefault();

        const membershipNumber =
            document.querySelector('#dispatch-member').value;

        const scheduledDate =
            document.querySelector('#scheduled-dispatch-date').value;

        const members = getRegisteredMembers();

        const member = members.find(function(item) {
            return item.membershipNumber === membershipNumber;
        });

        const message = document.querySelector('#dispatch-message');

        if (!member) {
            message.textContent = 'Please select a valid member.';
            return;
        }

       const activeCycle = getActiveCycle();
       

        if (!activeCycle) {
            alert('There is no active cycle.');
            return;
        }

        const success = addDispatch(
            member,
            scheduledDate,
            activeCycle.cycleNumber
        );

        if (success) {
            message.textContent = 'Dispatch scheduled successfully.';
            dispatchForm.reset();
            renderDispatches();
        } else {
            message.textContent = 'This member already has a dispatch scheduled for this date.';
        }
    });
}

function handleDispatchActions() {
    const dispatchTable = document.querySelector('#dispatch-list');

    if (!dispatchTable) return;

    dispatchTable.addEventListener('click', function(event) {
        if (!event.target.classList.contains('receive-dispatch-button')) {
            return;
        }

        const membershipNumber =
            event.target.dataset.membershipNumber;

        const scheduledDate =
            event.target.dataset.scheduledDate;

        const receivedDate = prompt('Enter the actual date received (YYYY-MM-DD):');

        if (!receivedDate) return;

        const success = markDispatchAsReceived(
            membershipNumber,
            scheduledDate,
            receivedDate
        );
        renderGroupReserve();


        if (success) {
            renderDispatches();
        }
    });
}

function renderMemberDispatch() {
    const currentMember = 'KVG001';

    const dispatches = getDispatches();

    const myDispatches = dispatches.filter(function(dispatch) {
        return dispatch.membershipNumber === currentMember;
    });

    const statusElement = document.querySelector('#member-dispatch-status');
    const dateElement = document.querySelector('#member-dispatch-date');

    if (!statusElement || !dateElement) return;

    if (myDispatches.length === 0) {
        statusElement.textContent = 'No dispatch record found';
        dateElement.textContent = '';
        return;
    }

    const latestDispatch = myDispatches[myDispatches.length - 1];

    statusElement.textContent = latestDispatch.status;

    if (latestDispatch.status === 'Received') {
        dateElement.textContent =
            `Received on: ${latestDispatch.actualDateReceived}`;
    } else {
        dateElement.textContent =
            `Scheduled for: ${latestDispatch.scheduledDate}`;
    }
}

function populateContributionMonthFilter() {
    const contributions = getContributions();
    const monthFilter = document.querySelector('#contribution-month');

    if (!monthFilter) return;
    const today = new Date();

    const currentMonthKey =
        `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

    const months = new Map();

    // Always include the current month
    months.set(
        currentMonthKey,
        today.toLocaleString('en', {
            month: 'long',
            year: 'numeric'
        })
    );

    // Collect months from saved contribution records
    contributions.forEach(function(contribution) {
        const key =
            `${contribution.year}-${String(contribution.monthIndex + 1).padStart(2, '0')}`;

        months.set(key, contribution.month);
    });

    monthFilter.innerHTML = '';

    [...months.entries()]
        .sort((a, b) => b[0].localeCompare(a[0]))
        .forEach(function([key, monthName]) {
            const option = document.createElement('option');

            option.value = key;
            option.textContent = monthName;

            monthFilter.appendChild(option);
        });

    monthFilter.value = currentMonthKey;
}

function renderContributions() {
    const monthFilter = document.querySelector('#contribution-month');

    if (!monthFilter || !contributionsTable) return;

    const contributions = getContributions();
    const selectedMonth = monthFilter.value;

    const filteredContributions = contributions.filter(function(contribution) {
        const contributionMonth =
            `${contribution.year}-${String(contribution.monthIndex + 1).padStart(2, '0')}`;

        return contributionMonth === selectedMonth;
    });

    contributionsTable.innerHTML = '';

    if (filteredContributions.length === 0) {
        contributionsTable.innerHTML = `
            <tr>
                <td colspan="9">No contribution records for this month.</td>
            </tr>
        `;
        return;
    }

    filteredContributions.forEach(function(contribution) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${contribution.membershipNumber}</td>
            <td>${contribution.memberName}</td>
            <td>${contribution.month}</td>
            <td>KSh ${contribution.amountDue.toLocaleString()}</td>
            <td>KSh ${contribution.amountPaid.toLocaleString()}</td>
            <td>KSh ${contribution.balance.toLocaleString()}</td>
            <td>—</td>
            <td>—</td>
            <td>${contribution.paymentStatus}</td>
        `;

        contributionsTable.appendChild(row);
    });
}

function formatLocalDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}


function calculateLateFine(contribution, currentDate) {
    const firstFineDate = new Date(
        contribution.year,
        contribution.monthIndex,
        PAYMENT_DEADLINE + 1
    );

    if (contribution.balance <= 0 || currentDate < firstFineDate) {
        return contribution.fines;
    }

    let nextFineDate = contribution.lastFineApplied
        ? new Date(contribution.lastFineApplied)
        : firstFineDate;

    if (contribution.lastFineApplied) {
        nextFineDate.setMonth(nextFineDate.getMonth() + 1);
    }

    while (nextFineDate <= currentDate) {
        contribution.fines += LATE_FINE;
        contribution.lastFineApplied = formatLocalDate(nextFineDate);

        nextFineDate.setMonth(nextFineDate.getMonth() + 1);
    }

    return contribution.fines;
}


function updateContributionFines() {
    const contributions = getContributions();
    const today = new Date();

    contributions.forEach(function(contribution) {
        calculateLateFine(contribution, today);
        
        contribution.balance =
            contribution.amountDue - contribution.amountPaid;

        if (contribution.balance <= 0) {
            contribution.paymentStatus = 'Paid';
        } else if (contribution.amountPaid > 0) {
            contribution.paymentStatus = 'Partially Paid';
        } else {
            contribution.paymentStatus = 'Not Paid';
        }
    });

    localStorage.setItem(
        'contributions',
        JSON.stringify(contributions)
    );
}


const fines = [
    {
        membershipNumber: 'KVG001',
        month: 'January 2026',
        amount: 100,
        amountPaid: 0,
        balance: 100
    },
    {
        membershipNumber: 'KVG001',
        month: 'February 2026',
        amount: 100,
        amountPaid: 0,
        balance: 100
    },
    {
        membershipNumber: 'KVG002',
        month: 'January 2026',
        amount: 100,
        amountPaid: 0,
        balance: 100
    }
];
function allocatePayment(payment, contributions, fines, membershipNumber) {
        

    const memberFines = fines.filter(function(fine) {
        return fine.membershipNumber === membershipNumber;
    });
    // Sort fines from oldest to newest
    memberFines.sort(function(a, b) {
        return new Date(a.month) - new Date(b.month);
    });
    // Pay outstanding fines first
    memberFines.forEach(function(fine) {
        if (payment <= 0) return;

        const amountToPay = Math.min(payment, fine.balance);

        fine.amountPaid += amountToPay;
        fine.balance -= amountToPay;
        payment -= amountToPay;
    });

            // Get this member's contributions
        const memberContributions = contributions.filter(function(contribution) {
            return contribution.membershipNumber === membershipNumber;
        });

        // Sort contributions from oldest to newest
        memberContributions.sort(function(a, b) {
            return new Date(a.month) - new Date(b.month);
        });

        // Pay outstanding monthly contributions
    memberContributions.forEach(function(contribution) {
        if (payment <= 0) return;

        const amountToPay = Math.min(payment, contribution.balance);

        contribution.amountPaid += amountToPay;
        contribution.balance -= amountToPay;
        payment -= amountToPay;
    });

  return {
        fines: memberFines,
        contributions: memberContributions,
        unallocatedAmount: payment
    };
}
populateContributionMonthFilter()
renderContributions();
updateContributionSummary();
populatePaymentMembers();
renderMpesaTransactions();
renderTransactionSummary();
renderPendingPayments();
renderMyPayments()
renderMemberContributions();
updateContributionFines();
renderMemberSummary()
renderMemberDispatch();
renderDispatches();
renderTotalMembers();
populateDispatchMembers();
handleDispatchForm();
handleDispatchActions();
renderPendingApplications();
renderMonthlyContributions();
handleGroupTransactionForm();
renderGroupTransactions();
renderGroupReserve();

function updateContributionSummary() {
    const monthFilter = document.querySelector('#contribution-month');

    if (!monthFilter) return;

    const expectedElement = document.querySelector('#expected-contributions');
    const receivedElement = document.querySelector('#received-contributions');
    const outstandingElement = document.querySelector('#outstanding-contributions');

    if (!expectedElement || !receivedElement || !outstandingElement) return;

    const contributions = getContributions();
    const selectedMonth = monthFilter.value;

    const filteredContributions = contributions.filter(function(contribution) {
        const contributionMonth =
            `${contribution.year}-${String(contribution.monthIndex + 1).padStart(2, '0')}`;

        return contributionMonth === selectedMonth;
    });

    const expected = filteredContributions.reduce(function(total, contribution) {
        return total + contribution.amountDue;
    }, 0);

    const received = filteredContributions.reduce(function(total, contribution) {
        return total + contribution.amountPaid;
    }, 0);

    const outstanding = filteredContributions.reduce(function(total, contribution) {
        return total + contribution.balance;
    }, 0);

    expectedElement.textContent = `KSh ${expected.toLocaleString()}`;
    receivedElement.textContent = `KSh ${received.toLocaleString()}`;
    outstandingElement.textContent = `KSh ${outstanding.toLocaleString()}`;
}

function populatePaymentMembers() {
    const paymentMember = document.querySelector('#payment-member');

    if (!paymentMember) return;

    const members = getRegisteredMembers();

    paymentMember.innerHTML = '<option value="">Select Member</option>';

    members.forEach(function(member) {
        const option = document.createElement('option');

        option.value = member.membershipNumber;
        option.textContent =
            `${member.membershipNumber} - ${member.fullName}`;

        paymentMember.appendChild(option);
    });
}

function renderPendingPayments() {
    const payments = JSON.parse(localStorage.getItem('payments')) || [];
    const paymentsTable = document.querySelector('#pending-payments-list');
    if (!paymentsTable) return;
    paymentsTable.innerHTML = '';

    const pendingPayments = payments.filter(function(payment) {
        return payment.status === 'Pending';
    });

    if (pendingPayments.length === 0) {
        paymentsTable.innerHTML = `
            <tr>
                <td colspan="7">No pending payments.</td>
            </tr>
        `;
        return;
    }

    pendingPayments.forEach(function(payment) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${payment.membershipNumber}</td>
            <td>KSh ${payment.amount.toLocaleString()}</td>
            <td>${payment.paymentDate}</td>
            <td>${payment.reference}</td>
            <td>${payment.method}</td>
            <td>${payment.status}</td>
            <td>
                <button type="button"
                    class="verify-payment-button"
                    data-payment-id="${payment.id}">
                    Verify
                </button>

                <button type="button"
                    class="reject-payment-button"
                    data-payment-id="${payment.id}">
                    Reject
                </button>
            </td>
        `;

        paymentsTable.appendChild(row);
    });
}

function allocateVerifiedPayment(payment) {
    if (
        !payment ||
        payment.status !== 'Verified' ||
        !payment.id ||
        !payment.membershipNumber ||
        !Number.isFinite(Number(payment.amount)) ||
        Number(payment.amount) <= 0
    ) {
        return 0;
    }

    const allocatedPayments = JSON.parse(
        localStorage.getItem('allocatedPayments')
    ) || [];

    if (allocatedPayments.includes(payment.id)) {
        return 0;
    }

    const contributions = getContributions();

    const memberContributions = contributions.filter(function(contribution) {
        return contribution.membershipNumber === payment.membershipNumber;
    });

    memberContributions.sort(function(a, b) {
        return Number(a.year) - Number(b.year) ||
            Number(a.monthIndex) - Number(b.monthIndex);
    });

    let remainingAmount = Number(payment.amount);

    const memberCredits = JSON.parse(
        localStorage.getItem('memberCredits')
    ) || [];

    const advances = getAdvances();

    const memberAdvance = advances.find(function(advance) {
        return (
            advance.membershipNumber === payment.membershipNumber &&
            Number(advance.outstandingBalance) > 0
        );
    });

    let advanceBalance = memberAdvance
        ? Number(memberAdvance.outstandingBalance)
        : 0;

    const hadOutstandingAdvance = Boolean(memberAdvance);

    let creditCreated = false;

    // Process the member's oldest outstanding obligations first.
    memberContributions.forEach(function(contribution) {
        if (remainingAmount <= 0) return;

        // 1. Pay outstanding fines first.
        const finesPaid = Number(contribution.finesPaid) || 0;
        const totalFines = Number(contribution.fines) || 0;

        const outstandingFine = Math.max(
            0,
            totalFines - finesPaid
        );

        if (outstandingFine > 0) {
            const finePayment = Math.min(
                remainingAmount,
                outstandingFine
            );

            contribution.finesPaid = finesPaid + finePayment;
            remainingAmount -= finePayment;
        }

        if (remainingAmount <= 0) return;

        // 2. Pay the outstanding monthly contribution.
        const amountDue = Number(contribution.amountDue) || 0;
        const amountPaid = Number(contribution.amountPaid) || 0;

        const outstandingContribution = Math.max(
            0,
            amountDue - amountPaid
        );

        if (outstandingContribution <= 0) return;

        const contributionPayment = Math.min(
            remainingAmount,
            outstandingContribution
        );

        contribution.amountPaid =
            amountPaid + contributionPayment;

        remainingAmount -= contributionPayment;

        // 3. Use the contribution payment to repay the advance.
        if (hadOutstandingAdvance && advanceBalance > 0) {
            const repayment = Math.min(
                contributionPayment,
                advanceBalance
            );

            advanceBalance -= repayment;

            memberAdvance.amountRepaid =
                (Number(memberAdvance.amountRepaid) || 0) + repayment;

            memberAdvance.outstandingBalance = advanceBalance;

            memberAdvance.repaymentStatus =
                advanceBalance === 0
                    ? 'Fully Repaid'
                    : 'Partially Repaid';

            // 4. Any contribution amount beyond the remaining
            // advance becomes member credit.
            const excessAfterRepayment =
                contributionPayment - repayment;

            if (excessAfterRepayment > 0) {
                memberCredits.push({
                    membershipNumber: payment.membershipNumber,
                    paymentId: payment.id,
                    amount: excessAfterRepayment,
                    date: new Date().toISOString()
                });

                creditCreated = true;
            }
        }
    });

    // Any payment amount left after all monthly obligations
    // is stored as member credit.
    if (remainingAmount > 0) {
        memberCredits.push({
            membershipNumber: payment.membershipNumber,
            paymentId: payment.id,
            amount: remainingAmount,
            date: new Date().toISOString()
        });

        creditCreated = true;
    }

    // Update contribution balances and payment statuses.
    memberContributions.forEach(function(contribution) {
        contribution.balance = Math.max(
            0,
            Number(contribution.amountDue) -
            Number(contribution.amountPaid)
        );

        if (contribution.balance === 0) {
            contribution.paymentStatus = 'Paid';
        } else if (Number(contribution.amountPaid) > 0) {
            contribution.paymentStatus = 'Partially Paid';
        } else {
            contribution.paymentStatus = 'Not Paid';
        }
    });

    // Save the updated records.
    localStorage.setItem(
        'contributions',
        JSON.stringify(contributions)
    );

    if (memberAdvance) {
        saveAdvances(advances);
    }

    if (creditCreated) {
        localStorage.setItem(
            'memberCredits',
            JSON.stringify(memberCredits)
        );
    }

    allocatedPayments.push(payment.id);

    localStorage.setItem(
        'allocatedPayments',
        JSON.stringify(allocatedPayments)
    );

    renderGroupReserve();

    return remainingAmount;
}


function countMissedPayments(membershipNumber) {
    const contributions = getContributions();

    const memberContributions = contributions.filter(function(contribution) {
        return contribution.membershipNumber === membershipNumber;
    });

  return memberContributions.filter(function(contribution) {
        return Number(contribution.amountPaid) === 0 &&
            Number(contribution.balance) > 0;
    }).length;
}

function isEligibleForAdvance(member, cycleNumber) {
    if (!member || member.status !== 'Active') {
        return false;
    }

    const missedPayments = countMissedPayments(
        member.membershipNumber
    );

    if (missedPayments >= 3) {
        return false;
    }

    const advances = getAdvances();

    const alreadyReceived = advances.some(function(advance) {
        return (
            advance.membershipNumber === member.membershipNumber &&
            advance.cycleNumber === cycleNumber
        );
    });

    return !alreadyReceived;
}
const pendingPaymentsTable = document.querySelector('#pending-payments-list');

if (pendingPaymentsTable) {
    pendingPaymentsTable.addEventListener('click', function(event) {

        const paymentId = event.target.dataset.paymentId;

        if (!paymentId) return;

        const payments = JSON.parse(localStorage.getItem('payments')) || [];

        const payment = payments.find(function(item) {
            return item.id === paymentId;
        });

        if (!payment) return;

       if (event.target.classList.contains('verify-payment-button')) {
            if (payment.status !== 'Pending') return;

            payment.status = 'Verified';

            allocateVerifiedPayment(payment);
        }

        if (event.target.classList.contains('reject-payment-button')) {
            payment.status = 'Rejected';
        }

        localStorage.setItem('payments', JSON.stringify(payments));

        renderPendingPayments();
        renderMpesaTransactions();
    });
}

function renderMpesaTransactions() {
    const transactionsTable = document.querySelector('#mpesa-transactions-list');

    if (!transactionsTable) return;

    const payments = JSON.parse(localStorage.getItem('payments')) || [];
    const members = getRegisteredMembers();

    transactionsTable.innerHTML = '';

    if (payments.length === 0) {
        transactionsTable.innerHTML = `
            <tr>
                <td colspan="6">No transactions recorded yet.</td>
            </tr>
        `;
        return;
    }

    payments.forEach(function(payment) {
        const member = members.find(function(member) {
            return member.membershipNumber === payment.membershipNumber;
        });

        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${payment.paymentDate}</td>
            <td>${member ? member.fullName : 'Unknown Member'}</td>
            <td>${payment.membershipNumber}</td>
            <td>${payment.reference}</td>
            <td>KSh ${payment.amount.toLocaleString()}</td>
            <td>${payment.status}</td>
        `;

        transactionsTable.appendChild(row);
    });
}

function renderTransactionSummary() {
    const totalElement = document.querySelector('#total-transactions')
    const verifiedElement = document.querySelector('#verified-payments')
    const pendingElement = document.querySelector('#pending-verification')

    // Exit if the transaction summary elements don't exist
    if (!totalElement || !verifiedElement || !pendingElement) {
        return
    }

    const payments = JSON.parse(localStorage.getItem('payments')) || []

    const totalTransactions = payments.length

    const verifiedPayments = payments
        .filter(function(payment) {
            return payment.status === 'Verified'
        })
        .reduce(function(total, payment) {
            return total + payment.amount
        }, 0)

    const pendingVerification = payments
        .filter(function(payment) {
            return payment.status === 'Pending'
        })
        .reduce(function(total, payment) {
            return total + payment.amount
        }, 0)

    totalElement.textContent = totalTransactions

    verifiedElement.textContent =
        `KSh ${verifiedPayments.toLocaleString()}`

    pendingElement.textContent =
        `KSh ${pendingVerification.toLocaleString()}`
}


function renderMyPayments() {
    const paymentsTable = document.querySelector('#my-payments-list');

    if (!paymentsTable) return;

    const payments = JSON.parse(localStorage.getItem('payments')) || [];

    // Temporary member identity for testing
    const currentMember = 'KVG001';

    const myPayments = payments.filter(function(payment) {
        return payment.membershipNumber === currentMember;
    });

    paymentsTable.innerHTML = '';

    if (myPayments.length === 0) {
        paymentsTable.innerHTML = `
            <tr>
                <td colspan="5">You have not recorded any payments yet.</td>
            </tr>
        `;
        return;
    }

    myPayments.forEach(function(payment) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${payment.paymentDate}</td>
            <td>${payment.reference}</td>
            <td>KSh ${payment.amount.toLocaleString()}</td>
            <td>${payment.method}</td>
            <td>${payment.status}</td>
        `;

        paymentsTable.appendChild(row);
    });
}


function renderMemberContributions() {
    const contributionsTable = document.querySelector(
        '#member-contributions-list'
    );

    if (!contributionsTable) return;

    const contributions = getContributions();

    // Temporary member identity for testing
    const currentMember = 'KVG001';

    const myContributions = contributions.filter(function(contribution) {
        return contribution.membershipNumber === currentMember;
    });

    contributionsTable.innerHTML = '';

    if (myContributions.length === 0) {
        contributionsTable.innerHTML = `
            <tr>
                <td colspan="7">No contribution records found.</td>
            </tr>
        `;
        return;
    }

    myContributions.forEach(function(contribution) {
        const balance = contribution.amountDue - contribution.amountPaid;

        let status = 'Unpaid';

        if (balance <= 0) {
            status = 'Paid';
        } else if (contribution.amountPaid > 0) {
            status = 'Partially Paid';
        }

        const row = document.createElement('tr');

       row.innerHTML = `
            <td>${contribution.month}</td>
            <td>KSh ${contribution.amountDue.toLocaleString()}</td>
            <td>KSh ${contribution.amountPaid.toLocaleString()}</td>
            <td>KSh ${balance.toLocaleString()}</td>
            <td>KSh ${(contribution.fines || 0).toLocaleString()}</td>
            <td>KSh ${(contribution.finesPaid || 0).toLocaleString()}</td>
            <td>${status}</td>
        `;

        contributionsTable.appendChild(row);
    });
}

function renderMemberSummary() {

    const summaryElement = document.querySelector('#contributions-made');

    if (!summaryElement) return;
    const currentMember = 'KVG001';

    const contributions = getContributions();

    const myContributions = contributions.filter(function(contribution) {
        return contribution.membershipNumber === currentMember;
    });

    // Count contribution months where something has been paid
    const contributionsMade = myContributions.filter(function(contribution) {
        return contribution.amountPaid > 0;
    }).length;

    // Calculate total contributions paid
    const totalContributions = myContributions.reduce(function(total, contribution) {
        return total + contribution.amountPaid;
    }, 0);

    // Count contribution months with an outstanding balance
    const missedContributions = myContributions.filter(function(contribution) {
        return contribution.balance > 0;
    }).length;

    // Calculate available member credit
    const memberCredits = JSON.parse(
        localStorage.getItem('memberCredits')
    ) || [];

    const availableCredit = memberCredits
        .filter(function(credit) {
            return credit.membershipNumber === currentMember;
        })
        .reduce(function(total, credit) {
            return total + credit.amount;
        }, 0);

        const outstandingFines = myContributions.reduce(function(total, contribution) {
            return total + (contribution.fines - (contribution.finesPaid || 0));
        }, 0);

        const outstandingContributions = myContributions.reduce(function(total, contribution) {
            return total + Math.max(0, contribution.amountDue - contribution.amountPaid);
        }, 0);

    document.querySelector('#contributions-made').textContent =
        `${contributionsMade} Payments`;

    document.querySelector('#total-contributions').textContent =
        `KSh ${totalContributions.toLocaleString()}`;

    document.querySelector('#missed-contributions').textContent =
        missedContributions;

    document.querySelector('#member-credit').textContent =
        `KSh ${availableCredit.toLocaleString()}`;

    document.querySelector('#outstanding-fines').textContent =
        `KSh ${outstandingFines.toLocaleString()}`;

    document.querySelector('#outstanding-contributions').textContent =
    `KSh ${outstandingContributions.toLocaleString()}`;
}

function renderTotalMembers() {
    const totalMembersElement = document.querySelector('#total-members')

    // Exit if this element doesn't exist on the current page
    if (!totalMembersElement) {
        return
    }

    const members = getRegisteredMembers()

    totalMembersElement.textContent = members.length
}

function renderPendingApplications() {
    const applicationsElement = document.querySelector('#pending-applications');

    if (!applicationsElement) return;

    const applications = JSON.parse(localStorage.getItem('applications')) || [];

    const pendingApplications = applications.filter(function(application) {
        return application.status === 'Pending';
    });

    applicationsElement.textContent = pendingApplications.length;
}

function renderMonthlyContributions() {
    const element = document.querySelector('#monthly-contributions');

    if (!element) return;

    const members = getRegisteredMembers();
    const monthlyTotal = members.length * MONTHLY_CONTRIBUTION;

    element.textContent = `KSh ${monthlyTotal.toLocaleString()}`;
}

function getGroupTransactions() {
    return JSON.parse(localStorage.getItem('groupTransactions')) || [];
}

function saveGroupTransactions(transactions) {
    localStorage.setItem('groupTransactions', JSON.stringify(transactions));
}

function handleGroupTransactionForm() {
    const form = document.querySelector('#group-transaction-form');

    if (!form) return;

    form.addEventListener('submit', function(event) {
        event.preventDefault();

        const transaction = {
            id: crypto.randomUUID(),
            date: document.querySelector('#transaction-date').value,
            description: document.querySelector('#transaction-description').value,
            category: document.querySelector('#transaction-category').value,
            type: document.querySelector('#transaction-type').value,
            amount: Number(document.querySelector('#transaction-amount').value),
            recordedBy: 'Leadership'
        };

        const transactions = getGroupTransactions();

        transactions.push(transaction);
        saveGroupTransactions(transactions);

        renderGroupTransactions();
        renderGroupReserve();

        document.querySelector('#transaction-message').textContent =
            'Transaction recorded successfully.';

        form.reset();
    });
}

function renderGroupTransactions() {
    const tableBody = document.querySelector('#group-transactions-list');

    if (!tableBody) return;

    const transactions = getGroupTransactions();

    tableBody.innerHTML = '';

    if (transactions.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6">No group transactions recorded yet.</td>
            </tr>
        `;
        return;
    }

    transactions.forEach(function(transaction) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${transaction.date}</td>
            <td>${transaction.description}</td>
            <td>${transaction.category}</td>
            <td>${transaction.type}</td>
            <td>KSh ${transaction.amount.toLocaleString()}</td>
            <td>${transaction.recordedBy}</td>
        `;

        tableBody.appendChild(row);
    });
}

function calculateGroupReserve() {
    const contributions = getContributions();
    const dispatches = getDispatches();
    const transactions = getGroupTransactions();

    const contributionsCollected = contributions.reduce(function(total, contribution) {
        return total + Number(contribution.amountPaid || 0);
    }, 0);

    const finesCollected = contributions.reduce(function(total, contribution) {
        return total + Number(contribution.finesPaid || 0);
    }, 0);

    const dispatchesPaid = dispatches
        .filter(function(dispatch) {
            return dispatch.status === 'Received';
        })
        .reduce(function(total, dispatch) {
            return total + Number(dispatch.amount || 0);
        }, 0);

    const otherIncome = transactions
        .filter(function(transaction) {
            return transaction.type === 'Income';
        })
        .reduce(function(total, transaction) {
            return total + Number(transaction.amount || 0);
        }, 0);

    const otherExpenses = transactions
        .filter(function(transaction) {
            return transaction.type === 'Expense';
        })
        .reduce(function(total, transaction) {
            return total + Number(transaction.amount || 0);
        }, 0);

        

    return contributionsCollected + finesCollected +
        otherIncome - dispatchesPaid - otherExpenses;
}

function renderGroupReserve() {
    const reserveElement = document.querySelector('#group-reserve');

    if (!reserveElement) return;

    const reserve = calculateGroupReserve();

    reserveElement.textContent = `KSh ${reserve.toLocaleString()}`;
}

function getAdvances() {
    return JSON.parse(
        localStorage.getItem('advances')
    ) || [];
}

function saveAdvances(advances) {
    localStorage.setItem(
        'advances',
        JSON.stringify(advances)
    );
}

function addAdvance(member, cycleNumber) {
    const advances = getAdvances();

    // Check whether the member has an unpaid advance.
    const outstandingAdvance = advances.find(function(advance) {
        return (
            advance.membershipNumber === member.membershipNumber &&
            Number(advance.outstandingBalance) > 0
        );
    });

    if (outstandingAdvance) {
        return false;
    }

    // Create the new advance.
    const newAdvance = {
        membershipNumber: member.membershipNumber,
        memberName: member.fullName,
        cycleNumber: cycleNumber,
        originalAdvance: 80000,
        amountRepaid: 0,
        outstandingBalance: 80000,
        repaymentStatus: 'Not Started'
    };

    advances.push(newAdvance);

    saveAdvances(advances);

    return true;
}

function getCycles() {
    return JSON.parse(
        localStorage.getItem('cycles')
    ) || [];
}

function getActiveCycle() {
    const cycles = getCycles();

    

    return cycles.find(function(cycle) {
        return cycle.status === 'Active';
    }) || null;
}

function saveCycles(cycles) {
    localStorage.setItem(
        'cycles',
        JSON.stringify(cycles)
    );
}

function createCycle(durationMonths) {
    const cycles = getCycles();

    const activeCycle = cycles.find(function(cycle) {
        return cycle.status === 'Active';
    });

    if (activeCycle) {
        return false;
    }

    const allowedDurations = [2, 3, 4];

    if (!allowedDurations.includes(durationMonths)) {
        return false;
    }

    const newCycle = {
        cycleNumber: cycles.length + 1,
        startDate: new Date().toISOString().split('T')[0],
        durationMonths: durationMonths,
        status: 'Active'
    };

    cycles.push(newCycle);

    saveCycles(cycles);

    return newCycle;
}

function completeCycle(cycleNumber) {
    const cycles = getCycles();

    const activeCycle = cycles.find(function(cycle) {
        return (
            cycle.cycleNumber === cycleNumber &&
            cycle.status === 'Active'
        );
    });

    if (!activeCycle) {
        return false;
    }

    const cycleDispatches = getDispatches().filter(function(dispatch) {
        return dispatch.cycleNumber === cycleNumber;
    });

    // Do not complete a cycle that has no dispatches.
    if (cycleDispatches.length === 0) {
        return false;
    }

    // Every dispatch must have been received.
    const hasPendingDispatch = cycleDispatches.some(function(dispatch) {
        return dispatch.status !== 'Received';
    });

    if (hasPendingDispatch) {
        return false;
    }

    activeCycle.status = 'Completed';
    activeCycle.completedDate = new Date().toISOString().split('T')[0];

    saveCycles(cycles);

    return true;
}

function getCycleParticipants() {
    return JSON.parse(
        localStorage.getItem('cycleParticipants')
    ) || [];
}

function saveCycleParticipants(participants) {
    localStorage.setItem(
        'cycleParticipants',
        JSON.stringify(participants)
    );
}

function enrollMemberInCycle(member, cycleNumber, priorityCategory) {

    const cycles = getCycles();

    const cycle = cycles.find(function(cycle) {
        return cycle.cycleNumber === cycleNumber;
    });

    if (!cycle || cycle.status !== 'Active') {
        return false;
    }
    const joinedDuringCycle =
        new Date(member.dateJoined) >= new Date(cycle.startDate);

    const dispatchEligibility = joinedDuringCycle
        ? 'Next Cycle'
        : 'Current Cycle';

    if (!member || !isEligibleForAdvance(member, cycleNumber)) {
        return false;
    }

    const advances = getAdvances();

    const outstandingAdvance = advances.find(function(advance) {
        return (
            advance.membershipNumber === member.membershipNumber &&
            Number(advance.outstandingBalance) > 0
        );
    });

    if (outstandingAdvance) {
        return false;
    }

    const participants = getCycleParticipants();

    const alreadyEnrolled = participants.some(function(participant) {
        return (
            participant.membershipNumber === member.membershipNumber &&
            participant.cycleNumber === cycleNumber
        );
    });

    if (alreadyEnrolled) {
        return false;
    }

    const newParticipant = {
    membershipNumber: member.membershipNumber,
    memberName: member.fullName,
    cycleNumber: cycleNumber,
    priorityCategory: priorityCategory,
    participationStatus: 'Enrolled',
    dispatchEligibility: dispatchEligibility,
    dispatchStatus: 'Pending',
    dateJoined: new Date().toISOString().split('T')[0]
};

    participants.push(newParticipant);

    saveCycleParticipants(participants);

    return true;
}



const paymentForm = document.querySelector('#payment-form');

if (paymentForm) {
    paymentForm.addEventListener('submit', function(event) {
        event.preventDefault();

        // Temporary logged-in member for testing
        const currentMember = 'KVG001';

        const payment = {
            id: crypto.randomUUID(),
            membershipNumber: currentMember,
            amount: Number(document.querySelector('#payment-amount').value),
            paymentDate: document.querySelector('#payment-date').value,
            reference: document.querySelector('#payment-reference').value.trim().toUpperCase(),
            method: document.querySelector('#payment-method').value,
            status: 'Pending',
            recordedAt: new Date().toISOString()
        };

        const payments = JSON.parse(localStorage.getItem('payments')) || [];
        renderMyPayments()

        const referenceExists = payments.some(function(existingPayment) {
            return existingPayment.reference === payment.reference;
        });

        const message = document.querySelector('#payment-message');

        if (referenceExists) {
            message.textContent = 'This transaction reference has already been recorded.';
            return;
        }

        payments.push(payment);

        localStorage.setItem('payments', JSON.stringify(payments));

        if (typeof renderPendingPayments === 'function') {
            renderPendingPayments();
        }

        if (typeof renderMpesaTransactions === 'function') {
            renderMpesaTransactions();
        }

        message.textContent = 'Payment recorded and awaiting verification.';

        paymentForm.reset();
    });
}

const monthFilter = document.querySelector('#contribution-month');

if (monthFilter) {
    monthFilter.addEventListener('change', function() {
        renderContributions();
        updateContributionSummary();
    });
}

const today = new Date();

const currentMonthContributions = createMonthlyRecords(
    today.getFullYear(),
    today.getMonth()
);

saveContributions(currentMonthContributions);

console.log(
    JSON.parse(localStorage.getItem('contributions'))
);

