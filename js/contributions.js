// KAVUUS GROUP - CONTRIBUTIONS, PAYMENTS, FINES, DISPATCHES,
// CYCLES, ADVANCES, LEDGER, ANNOUNCEMENTS RENDERING

const MONTHLY_CONTRIBUTION = 2000;
const LATE_FINE = 100;
const PAYMENT_DEADLINE = 5;
const DISPATCH_AMOUNT = 80000;

function uid() {
    if (window.crypto && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
}

// --------------------------------------------------
// CURRENT MEMBER (replaces the hardcoded 'KVG001')
// --------------------------------------------------

function getCurrentMember() {
    const loggedInUser = JSON.parse(localStorage.getItem('loggedInUser'));

    if (!loggedInUser || loggedInUser.role !== 'member') {
        return null;
    }

    return getRegisteredMembers().find(function(member) {
        return member.email === loggedInUser.email;
    }) || null;
}

function getCurrentMembershipNumber() {
    const member = getCurrentMember();
    return member ? member.membershipNumber : null;
}

// --------------------------------------------------
// MEMBERS
// --------------------------------------------------

function getRegisteredMembers() {
    return JSON.parse(localStorage.getItem('members')) || [];
}

// --------------------------------------------------
// CONTRIBUTIONS
// --------------------------------------------------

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
            finesPaid: 0,
            paymentStatus: 'Not Paid',
            lastFineApplied: null,
            year: year,
            monthIndex: monthIndex,
        };

        contributions.push(record);
    });

    return contributions;
}

function createMonthlyRecords(year, monthIndex) {
    return generateMonthlyContributions(
        getRegisteredMembers(),
        year,
        monthIndex
    );
}

function saveContributions(newContributions) {
    const existingContributions = getContributions();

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
    return JSON.parse(localStorage.getItem('contributions')) || [];
}

// --------------------------------------------------
// PAYMENTS
// --------------------------------------------------

function getPayments() {
    return JSON.parse(localStorage.getItem('payments')) || [];
}

function savePayments(payments) {
    localStorage.setItem('payments', JSON.stringify(payments));
}

function findLastVerifiedPaymentForMonth(membershipNumber, year, monthIndex) {
    return getPayments()
        .filter(function(payment) {
            if (payment.membershipNumber !== membershipNumber ||
                payment.status !== 'Verified') {
                return false;
            }
            const paidDate = new Date(payment.paymentDate);
            return paidDate.getFullYear() === year &&
                paidDate.getMonth() === monthIndex;
        })
        .sort(function(a, b) {
            return new Date(b.paymentDate) - new Date(a.paymentDate);
        })[0] || null;
}

// --------------------------------------------------
// MEETING FINES (new data model)
// --------------------------------------------------

function getMeetingFines() {
    return JSON.parse(localStorage.getItem('meetingFines')) || [];
}

function saveMeetingFines(fines) {
    localStorage.setItem('meetingFines', JSON.stringify(fines));
}

function populateFineMembers() {
    const fineMemberSelect = document.querySelector('#fine-member');

    if (!fineMemberSelect) return;

    fineMemberSelect.innerHTML = '<option value="">Select Member</option>';

    getRegisteredMembers().forEach(function(member) {
        const option = document.createElement('option');

        option.value = member.membershipNumber;
        option.textContent =
            `${member.membershipNumber} - ${member.fullName}`;

        fineMemberSelect.appendChild(option);
    });
}

function handleMeetingFineForm() {
    const form = document.querySelector('#meeting-fine-form');

    if (!form) return;

    form.addEventListener('submit', function(event) {
        event.preventDefault();

        const membershipNumber =
            document.querySelector('#fine-member').value;

        const member = getRegisteredMembers().find(function(member) {
            return member.membershipNumber === membershipNumber;
        });

        const message = document.querySelector('#meeting-fine-message');

        if (!member) {
            message.textContent = 'Please select a valid member.';
            return;
        }

        const fines = getMeetingFines();

        fines.push({
            id: uid(),
            membershipNumber: member.membershipNumber,
            memberName: member.fullName,
            date: document.querySelector('#fine-date').value,
            amount: Number(document.querySelector('#fine-amount').value),
            reason: document.querySelector('#fine-reason').value.trim(),
            amountPaid: 0,
            status: 'Unpaid'
        });

        saveMeetingFines(fines);

        message.textContent = 'Meeting fine recorded.';

        renderMeetingFines();
        renderFinancialReports();

        form.reset();
    });
}

function renderMeetingFines() {
    const tableBody = document.querySelector('#meeting-fines-list');

    if (!tableBody) return;

    const fines = getMeetingFines();

    tableBody.innerHTML = '';

    if (fines.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6">No meeting fines recorded yet.</td>
            </tr>
        `;
        return;
    }

    fines.forEach(function(fine) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${fine.date}</td>
            <td>${fine.membershipNumber}</td>
            <td></td>
            <td>KSh ${Number(fine.amount).toLocaleString()}</td>
            <td>${fine.reason}</td>
            <td>
                ${fine.status === 'Unpaid'
                    ? `<button type="button" class="pay-fine-button"
                        data-fine-id="${fine.id}">Mark Paid</button>`
                    : 'Paid'}
            </td>
        `;

        row.querySelectorAll('td')[2].textContent = fine.memberName;

        tableBody.appendChild(row);
    });
}

function handleMeetingFineActions() {
    const tableBody = document.querySelector('#meeting-fines-list');

    if (!tableBody) return;

    tableBody.addEventListener('click', function(event) {
        if (!event.target.classList.contains('pay-fine-button')) return;

        const fines = getMeetingFines();

        const fine = fines.find(function(item) {
            return item.id === event.target.dataset.fineId;
        });

        if (!fine) return;

        fine.status = 'Paid';

        saveMeetingFines(fines);

        renderMeetingFines();
        renderFinancialReports();
    });
}

function renderMemberMeetingFines() {
    const element = document.querySelector('#missed-meeting-fines');

    if (!element) return;

    const membershipNumber = getCurrentMembershipNumber();

    if (!membershipNumber) {
        element.textContent = 'KSh 0';
        return;
    }

    const unpaid = getMeetingFines().filter(function(fine) {
        return fine.membershipNumber === membershipNumber &&
            fine.status === 'Unpaid';
    });

    const total = unpaid.reduce(function(sum, fine) {
        return sum + Number(fine.amount || 0);
    }, 0);

    element.textContent = unpaid.length === 0
        ? 'KSh 0'
        : `KSh ${total.toLocaleString()} (${unpaid.length} unpaid)`;
}

// --------------------------------------------------
// FINES ACCRUAL
// --------------------------------------------------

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

    localStorage.setItem('contributions', JSON.stringify(contributions));
}

// --------------------------------------------------
// PAYMENT ALLOCATION TRAIL
// Every verified payment gets an itemized record of where each
// shilling went, so payments always reconcile with the books.
// --------------------------------------------------

function getPaymentAllocations() {
    return JSON.parse(localStorage.getItem('paymentAllocations')) || [];
}

function savePaymentAllocations(records) {
    localStorage.setItem('paymentAllocations', JSON.stringify(records));
}

function getPaymentAllocation(paymentId) {
    return getPaymentAllocations().find(function(record) {
        return record.paymentId === paymentId;
    }) || null;
}

function formatAllocationBreakdown(paymentId) {
    const record = getPaymentAllocation(paymentId);

    if (!record) {
        return 'Verified before reconciliation tracking';
    }

    return record.allocations.map(function(allocation) {
        const label = allocation.detail
            ? `${allocation.type} (${allocation.detail})`
            : allocation.type;

        return `${label}: KSh ${Number(allocation.amount).toLocaleString()}`;
    }).join('; ');
}

// --------------------------------------------------
// VERIFIED PAYMENT ALLOCATION
// --------------------------------------------------

function getAdvanceRepayments() {
    return JSON.parse(localStorage.getItem('advanceRepayments')) || [];
}

function saveAdvanceRepayments(repayments) {
    localStorage.setItem('advanceRepayments', JSON.stringify(repayments));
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

    const member = getRegisteredMembers().find(function(item) {
        return item.membershipNumber === payment.membershipNumber;
    });

    if (!member || !member.dateJoined) {
        return 0;
    }

    const joinedDate = new Date(member.dateJoined);

    if (isNaN(joinedDate.getTime())) {
        return 0;
    }

    // Get only contribution records whose deadlines
    // were not before the member joined.
    const memberContributions = contributions.filter(function(contribution) {
        if (contribution.membershipNumber !== payment.membershipNumber) {
            return false;
        }

        const year = Number(contribution.year);
        const monthName = String(contribution.month).split(' ')[0];

        const monthIndex = new Date(
            `${monthName} 1, ${year}`
        ).getMonth();

        if (!Number.isInteger(year) || isNaN(monthIndex)) {
            return false;
        }

        const deadline = new Date(
            year,
            monthIndex,
            5,
            23,
            59,
            59,
            999
        );

        return deadline > joinedDate;
    });

    // Oldest contribution records first.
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

    let totalRepaidFromThisPayment = 0;

    let creditCreated = false;

    // Itemized record of where the payment goes.
    const allocations = [];

    // --------------------------------------------------
    // 1. PAY CONTRIBUTION FINES FIRST.
    // --------------------------------------------------

    memberContributions.forEach(function(contribution) {
        if (remainingAmount <= 0) return;

        const finesPaid = Number(contribution.finesPaid) || 0;
        const totalFines = Number(contribution.fines) || 0;

        const outstandingFine = Math.max(
            0,
            totalFines - finesPaid
        );

        if (outstandingFine <= 0) return;

        const finePayment = Math.min(
            remainingAmount,
            outstandingFine
        );

        contribution.finesPaid = finesPaid + finePayment;

        allocations.push({
            type: 'Fine',
            detail: contribution.month,
            amount: finePayment
        });

        remainingAmount -= finePayment;
    });

    // --------------------------------------------------
    // 2. PAY MEETING FINES SECOND.
    // --------------------------------------------------

    const meetingFines = getMeetingFines();

    let meetingFinesChanged = false;

    meetingFines
        .filter(function(fine) {
            return (
                fine.membershipNumber === payment.membershipNumber &&
                fine.status === 'Unpaid'
            );
        })
        .sort(function(a, b) {
            return new Date(a.date) - new Date(b.date);
        })
        .forEach(function(fine) {
            if (remainingAmount <= 0) return;

            const outstanding = Math.max(
                0,
                Number(fine.amount) -
                (Number(fine.amountPaid) || 0)
            );

            if (outstanding <= 0) return;

            const paymentTowardFine = Math.min(
                remainingAmount,
                outstanding
            );

            fine.amountPaid =
                (Number(fine.amountPaid) || 0) +
                paymentTowardFine;

            if (fine.amountPaid >= Number(fine.amount)) {
                fine.status = 'Paid';
            }

            allocations.push({
                type: 'Meeting Fine',
                detail: fine.reason,
                amount: paymentTowardFine
            });

            remainingAmount -= paymentTowardFine;

            meetingFinesChanged = true;
        });

    // --------------------------------------------------
    // 3. PAY MONTHLY CONTRIBUTIONS THIRD.
    // --------------------------------------------------

    memberContributions.forEach(function(contribution) {
        if (remainingAmount <= 0) return;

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

        allocations.push({
            type: 'Contribution',
            detail: contribution.month,
            amount: contributionPayment
        });

        remainingAmount -= contributionPayment;

        // --------------------------------------------------
        // 4. USE THE CONTRIBUTION PAYMENT TO REPAY ADVANCE.
        // --------------------------------------------------

        if (hadOutstandingAdvance && advanceBalance > 0) {
            const repayment = Math.min(
                contributionPayment,
                advanceBalance
            );

            advanceBalance -= repayment;

            totalRepaidFromThisPayment += repayment;

            allocations.push({
                type: 'Advance Repayment',
                detail: 'Cycle ' + (memberAdvance.cycleNumber || '-'),
                amount: repayment
            });

            memberAdvance.amountRepaid =
                (Number(memberAdvance.amountRepaid) || 0) +
                repayment;

            memberAdvance.outstandingBalance = advanceBalance;

            memberAdvance.repaymentStatus =
                advanceBalance === 0
                    ? 'Fully Repaid'
                    : 'Partially Repaid';

            // --------------------------------------------------
            // 5. EXCESS AFTER ADVANCE REPAYMENT BECOMES CREDIT.
            // --------------------------------------------------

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

                allocations.push({
                    type: 'Member Credit',
                    detail: '',
                    amount: excessAfterRepayment
                });
            }
        }
    });

    // --------------------------------------------------
    // 6. ANY REMAINING PAYMENT BECOMES MEMBER CREDIT.
    // --------------------------------------------------

    if (remainingAmount > 0) {
        memberCredits.push({
            membershipNumber: payment.membershipNumber,
            paymentId: payment.id,
            amount: remainingAmount,
            date: new Date().toISOString()
        });

        creditCreated = true;

        allocations.push({
            type: 'Member Credit',
            detail: '',
            amount: remainingAmount
        });

        remainingAmount = 0;
    }

    // --------------------------------------------------
    // 7. UPDATE CONTRIBUTION BALANCES AND STATUSES.
    // --------------------------------------------------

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

    // --------------------------------------------------
    // 8. SAVE ALL UPDATED RECORDS.
    // --------------------------------------------------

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

    if (meetingFinesChanged) {
        saveMeetingFines(meetingFines);
    }

    // --------------------------------------------------
    // 9. RECORD ADVANCE REPAYMENT HISTORY.
    // --------------------------------------------------

    if (totalRepaidFromThisPayment > 0) {
        const repayments = getAdvanceRepayments();

        repayments.push({
            date: payment.paymentDate,
            membershipNumber: payment.membershipNumber,
            reference: payment.reference,
            amount: totalRepaidFromThisPayment
        });

        saveAdvanceRepayments(repayments);
    }

    // --------------------------------------------------
    // 10. SAVE ITEMIZED PAYMENT ALLOCATION.
    // --------------------------------------------------

    const allocationRecords = getPaymentAllocations();

    allocationRecords.push({
        paymentId: payment.id,
        membershipNumber: payment.membershipNumber,
        reference: payment.reference,
        paymentDate: payment.paymentDate,
        total: Number(payment.amount),
        allocations: allocations
    });

    savePaymentAllocations(allocationRecords);

    // Prevent the same payment from being allocated twice.
    allocatedPayments.push(payment.id);

    localStorage.setItem(
        'allocatedPayments',
        JSON.stringify(allocatedPayments)
    );

    renderGroupReserve();

    return remainingAmount;
}


// --------------------------------------------------
// ADVANCES
// --------------------------------------------------

function getAdvances() {
    return JSON.parse(localStorage.getItem('advances')) || [];
}

function saveAdvances(advances) {
    localStorage.setItem('advances', JSON.stringify(advances));
}

function getAdvanceStats() {
    const advances = getAdvances();

    return advances.reduce(function(stats, advance) {
        stats.issued += Number(advance.originalAdvance) ||
            Number(advance.grossAllocation) || 0;
        stats.repaid += Number(advance.amountRepaid) || 0;
        stats.outstanding += Number(advance.outstandingBalance) || 0;
        return stats;
    }, { issued: 0, repaid: 0, outstanding: 0 });
}

function renderAdvancesSummary() {
    const issuedElement = document.querySelector('#total-advances-issued');
    const repaidElement = document.querySelector('#total-advances-repaid');
    const outstandingElement =
        document.querySelector('#outstanding-advances');

    if (!issuedElement || !repaidElement || !outstandingElement) return;

    const stats = getAdvanceStats();

    issuedElement.textContent = `KSh ${stats.issued.toLocaleString()}`;
    repaidElement.textContent = `KSh ${stats.repaid.toLocaleString()}`;
    outstandingElement.textContent = `KSh ${stats.outstanding.toLocaleString()}`;
}

function renderAdvancesList() {
    const tableBody = document.querySelector('#advances-list');

    if (!tableBody) return;

    const advances = getAdvances();

    tableBody.innerHTML = '';

    if (advances.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6">No advance records found.</td>
            </tr>
        `;
        return;
    }

    advances.forEach(function(advance) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${advance.membershipNumber}</td>
            <td></td>
            <td>KSh ${Number(advance.originalAdvance || advance.grossAllocation || 0).toLocaleString()}</td>
            <td>KSh ${Number(advance.amountRepaid || 0).toLocaleString()}</td>
            <td>KSh ${Number(advance.outstandingBalance || 0).toLocaleString()}</td>
            <td>${advance.repaymentStatus || 'Not Started'}</td>
        `;

        row.querySelectorAll('td')[1].textContent = advance.memberName;

        tableBody.appendChild(row);
    });
}

function renderAdvanceRepayments() {
    const tableBody = document.querySelector('#advance-repayments-list');

    if (!tableBody) return;

    const repayments = getAdvanceRepayments();

    tableBody.innerHTML = '';

    if (repayments.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="5">No advance repayments recorded yet.</td>
            </tr>
        `;
        return;
    }

    repayments.forEach(function(repayment) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${repayment.date}</td>
            <td>${repayment.membershipNumber}</td>
            <td>${repayment.reference}</td>
            <td>KSh ${Number(repayment.amount).toLocaleString()}</td>
            <td>Verified</td>
        `;

        tableBody.appendChild(row);
    });
}


function countMissedPayments(membershipNumber) {
    const member = getRegisteredMembers().find(function(item) {
        return item.membershipNumber === membershipNumber;
    });

    if (!member || !member.dateJoined) {
        return 0;
    }

    const joinedDate = new Date(member.dateJoined);

    const joinedYear = joinedDate.getFullYear();
    const joinedMonth = joinedDate.getMonth();

    const today = new Date();

    return getContributions().filter(function(contribution) {
        if (contribution.membershipNumber !== membershipNumber) {
            return false;
        }

        const amountPaid = Number(contribution.amountPaid) || 0;
        const balance = Number(contribution.balance) || 0;

        // Ignore fully paid contributions.
        if (amountPaid > 0 || balance <= 0) {
            return false;
        }

        const year = Number(contribution.year);

        // Extract the month name from labels such as "January 2026".
        const monthName = String(contribution.month).split(' ')[0];

        const monthIndex = new Date(
            `${monthName} 1, ${year}`
        ).getMonth();

        // Ignore invalid dates.
        if (!Number.isInteger(year) || isNaN(monthIndex)) {
            return false;
        }

        // Ignore months before the member joined.
        const beforeJoining =
            year < joinedYear ||
            (year === joinedYear && monthIndex < joinedMonth);

        if (beforeJoining) {
            return false;
        }

        // Payment is overdue only after the 5th.
        // Payment deadline is the 5th of the month.
        const deadline = new Date(
            year,
            monthIndex,
            5,
            23, 59, 59, 999
        );

        // Do not count a deadline that passed before the member joined.
        if (deadline <= joinedDate) {
            return false;
        }

        // Count only if the deadline has passed.
        return today > deadline;

    }).length;
}


function isEligibleForAdvance(member, cycleNumber) {
    if (!member || member.status !== 'Active') {
        return false;
    }

    if (countMissedPayments(member.membershipNumber) >= 3) {
        return false;
    }

    const alreadyReceived = getAdvances().some(function(advance) {
        return (
            advance.membershipNumber === member.membershipNumber &&
            advance.cycleNumber === cycleNumber
        );
    });

    return !alreadyReceived;
}

// --------------------------------------------------
// DISPATCHES
// --------------------------------------------------

function getDispatches() {
    return JSON.parse(localStorage.getItem('dispatches')) || [];
}

function saveDispatches(dispatches) {
    localStorage.setItem('dispatches', JSON.stringify(dispatches));
}

function addDispatch(member, scheduledDate, cycleNumber) {
    const dispatches = getDispatches();

    const participants = getCycleParticipants();

    const participant = participants.find(function(item) {
        return (
            item.membershipNumber === member.membershipNumber &&
            item.cycleNumber === cycleNumber &&
            item.participationStatus === 'Enrolled'
        );
    });

    if (!participant) {
        return false;
    }

    if (participant.dispatchEligibility !== 'Current Cycle') {
        return false;
    }

    if (!isEligibleForAdvance(member, cycleNumber)) {
        return false;
    }

    const outstandingAdvance = getAdvances().some(function(advance) {
        return (
            advance.membershipNumber === member.membershipNumber &&
            Number(advance.outstandingBalance) > 0
        );
    });

    if (outstandingAdvance) {
        return false;
    }

    const alreadyExists = dispatches.some(function(dispatch) {
        return (
            dispatch.membershipNumber === member.membershipNumber &&
            dispatch.cycleNumber === cycleNumber
        );
    });

    if (alreadyExists) {
        return false;
    }

    dispatches.push({
        membershipNumber: member.membershipNumber,
        memberName: member.fullName,
        scheduledDate: scheduledDate,
        cycleNumber: cycleNumber,
        amount: DISPATCH_AMOUNT,
        status: 'Upcoming',
        actualDateReceived: null
    });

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

    if (!dispatch || dispatch.status !== 'Upcoming') {
        return false;
    }

    const member = getRegisteredMembers().find(function(item) {
        return item.membershipNumber === membershipNumber;
    });

    if (!member || !isEligibleForAdvance(member, dispatch.cycleNumber)) {
        return false;
    }

    const advances = getAdvances();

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

    const availableCredit = memberCredits
        .filter(function(credit) {
            return credit.membershipNumber === membershipNumber;
        })
        .reduce(function(total, credit) {
            return total + Math.max(0, Number(credit.amount) || 0);
        }, 0);

    const grossAllocation = Number(dispatch.grossAllocation) || DISPATCH_AMOUNT;

    const creditApplied = Math.min(availableCredit, grossAllocation);

    const netAdvance = grossAllocation - creditApplied;

    // Consume credits oldest-first.
    let creditToConsume = creditApplied;

    const updatedCredits = memberCredits.map(function(credit) {
        if (
            credit.membershipNumber !== membershipNumber ||
            creditToConsume <= 0
        ) {
            return credit;
        }

        const creditAmount = Math.max(0, Number(credit.amount) || 0);

        const amountToConsume = Math.min(creditAmount, creditToConsume);

        creditToConsume -= amountToConsume;

        return {
            ...credit,
            amount: creditAmount - amountToConsume
        };
    }).filter(function(credit) {
        return Number(credit.amount) > 0;
    });

    advances.push({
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
    });

    dispatch.grossAllocation = grossAllocation;
    dispatch.creditApplied = creditApplied;
    dispatch.amount = netAdvance;
    dispatch.status = 'Received';
    dispatch.actualDateReceived = receivedDate;

    saveAdvances(advances);
    saveDispatches(dispatches);

    localStorage.setItem('memberCredits', JSON.stringify(updatedCredits));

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
            <td></td>
            <td>${dispatch.scheduledDate}</td>
            <td>KSh ${Number(dispatch.amount).toLocaleString()}</td>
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

        row.querySelectorAll('td')[1].textContent = dispatch.memberName;

        dispatchTable.appendChild(row);
    });
}

function renderNextDispatch() {
    const element = document.querySelector('#next-dispatch');

    if (!element) return;

    const upcoming = getDispatches()
        .filter(function(dispatch) {
            return dispatch.status === 'Upcoming';
        })
        .sort(function(a, b) {
            return new Date(a.scheduledDate) - new Date(b.scheduledDate);
        });

    if (upcoming.length === 0) {
        element.textContent = 'None scheduled';
        return;
    }

    element.textContent =
        `${upcoming[0].memberName} - ${upcoming[0].scheduledDate}`;
}

function populateDispatchMembers() {
    const memberSelect = document.querySelector('#dispatch-member');

    if (!memberSelect) return;

    memberSelect.innerHTML = '<option value="">Select a member</option>';

    getRegisteredMembers().forEach(function(member) {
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

        const member = getRegisteredMembers().find(function(item) {
            return item.membershipNumber === membershipNumber;
        });

        const message = document.querySelector('#dispatch-message');

        if (!member) {
            message.textContent = 'Please select a valid member.';
            return;
        }

        const activeCycle = getActiveCycle();

        if (!activeCycle) {
            message.textContent = 'There is no active cycle.';
            return;
        }

        const participants = getCycleParticipants();

        const participant = participants.find(function(item) {
            return (
                item.membershipNumber === membershipNumber &&
                item.cycleNumber === activeCycle.cycleNumber &&
                item.participationStatus === 'Enrolled'
            );
        });

        if (!participant) {
            message.textContent =
                'This member is not enrolled in the active cycle.';
            return;
        }

        if (participant.dispatchEligibility !== 'Current Cycle') {
            message.textContent =
                'This member is eligible for dispatch in the next cycle.';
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
            renderNextDispatch();
        } else {
            message.textContent =
                'This member already has a dispatch scheduled for this cycle.';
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

        const membershipNumber = event.target.dataset.membershipNumber;
        const scheduledDate = event.target.dataset.scheduledDate;

        const receivedDate = prompt(
            'Enter the actual date received (YYYY-MM-DD):'
        );

        if (!receivedDate) return;

        const success = markDispatchAsReceived(
            membershipNumber,
            scheduledDate,
            receivedDate
        );

        if (success) {
            renderDispatches();
            renderNextDispatch();
            renderAdvancesSummary();
            renderAdvancesList();
            renderFinancialReports();
            renderGroupReserve();
        }
    });
}

// --------------------------------------------------
// MEMBER DISPATCH VIEWS
// --------------------------------------------------

function renderMemberDispatch() {
    const membershipNumber = getCurrentMembershipNumber();

    const statusElement = document.querySelector('#member-dispatch-status');
    const dateElement = document.querySelector('#member-dispatch-date');

    if (!statusElement || !dateElement) return;

    if (!membershipNumber) {
        statusElement.textContent = 'No dispatch record found';
        dateElement.textContent = '';
        return;
    }

    const myDispatches = getDispatches().filter(function(dispatch) {
        return dispatch.membershipNumber === membershipNumber;
    });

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

function renderMemberDispatchHistory() {
    const tableBody = document.querySelector('#member-dispatch-list');

    if (!tableBody) return;

    const membershipNumber = getCurrentMembershipNumber();

    tableBody.innerHTML = '';

    if (!membershipNumber) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="4">No dispatch records found.</td>
            </tr>
        `;
        return;
    }

    const myDispatches = getDispatches().filter(function(dispatch) {
        return dispatch.membershipNumber === membershipNumber;
    });

    if (myDispatches.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="4">No dispatch records found.</td>
            </tr>
        `;
        return;
    }

    myDispatches.forEach(function(dispatch) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>Cycle ${dispatch.cycleNumber}</td>
            <td>KSh ${Number(dispatch.amount).toLocaleString()}</td>
            <td>${dispatch.actualDateReceived || '--'}</td>
            <td>${dispatch.status}</td>
        `;

        tableBody.appendChild(row);
    });
}

// --------------------------------------------------
// CONTRIBUTIONS - FILTERING, RENDERING, SUMMARY
// --------------------------------------------------

function populateContributionMonthFilter() {
    const monthFilter = document.querySelector('#contribution-month');

    if (!monthFilter) return;

    const contributions = getContributions();
    const today = new Date();

    const currentMonthKey =
        `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

    const months = new Map();

    months.set(
        currentMonthKey,
        today.toLocaleString('en', { month: 'long', year: 'numeric' })
    );

    contributions.forEach(function(contribution) {
        const key =
            `${contribution.year}-${String(contribution.monthIndex + 1).padStart(2, '0')}`;

        months.set(key, contribution.month);
    });

    monthFilter.innerHTML = '';

    [...months.entries()]
        .sort(function(a, b) { return b[0].localeCompare(a[0]); })
        .forEach(function(entry) {
            const option = document.createElement('option');

            option.value = entry[0];
            option.textContent = entry[1];

            monthFilter.appendChild(option);
        });

    monthFilter.value = currentMonthKey;

    const allOption = document.createElement('option');
    allOption.value = 'all';
    allOption.textContent = 'All months';
    monthFilter.appendChild(allOption);
}

function renderContributions() {
    const monthFilter = document.querySelector('#contribution-month');

    if (!monthFilter || !contributionsTable) return;

    const selectedMonth = monthFilter.value;

    const filteredContributions = getContributions().filter(function(contribution) {
        const contributionMonth =
            `${contribution.year}-${String(contribution.monthIndex + 1).padStart(2, '0')}`;

        return selectedMonth === 'all' ||
            contributionMonth === selectedMonth;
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
        const lastPayment = findLastVerifiedPaymentForMonth(
            contribution.membershipNumber,
            contribution.year,
            contribution.monthIndex
        );

        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${contribution.membershipNumber}</td>
            <td></td>
            <td>${contribution.month}</td>
            <td>KSh ${Number(contribution.amountDue).toLocaleString()}</td>
            <td>KSh ${Number(contribution.amountPaid).toLocaleString()}</td>
            <td>KSh ${Number(contribution.balance).toLocaleString()}</td>
            <td>${lastPayment ? lastPayment.paymentDate : '—'}</td>
            <td>${lastPayment ? lastPayment.reference : '—'}</td>
            <td>${contribution.paymentStatus}</td>
        `;

        row.querySelectorAll('td')[1].textContent = contribution.memberName;

        contributionsTable.appendChild(row);
    });
}

function updateContributionSummary() {
    const monthFilter = document.querySelector('#contribution-month');

    if (!monthFilter) return;

    const expectedElement = document.querySelector('#expected-contributions');
    const receivedElement = document.querySelector('#received-contributions');
    const outstandingElement =
        document.querySelector('#outstanding-contributions');

    if (!expectedElement || !receivedElement || !outstandingElement) return;

    const selectedMonth = monthFilter.value;

    const filteredContributions = getContributions().filter(function(contribution) {
        const contributionMonth =
            `${contribution.year}-${String(contribution.monthIndex + 1).padStart(2, '0')}`;

        return selectedMonth === 'all' ||
            contributionMonth === selectedMonth;
    });

    const expected = filteredContributions.reduce(function(total, contribution) {
        return total + Number(contribution.amountDue || 0);
    }, 0);

    const received = filteredContributions.reduce(function(total, contribution) {
        return total + Number(contribution.amountPaid || 0);
    }, 0);

    const outstanding = filteredContributions.reduce(function(total, contribution) {
        return total + Number(contribution.balance || 0);
    }, 0);

    expectedElement.textContent = `KSh ${expected.toLocaleString()}`;
    receivedElement.textContent = `KSh ${received.toLocaleString()}`;
    outstandingElement.textContent = `KSh ${outstanding.toLocaleString()}`;
}

// --------------------------------------------------
// PENDING PAYMENTS / VERIFICATION
// --------------------------------------------------

function renderPendingPayments() {
    const paymentsTable = document.querySelector('#pending-payments-list');

    if (!paymentsTable) return;

    const pendingPayments = getPayments().filter(function(payment) {
        return payment.status === 'Pending';
    });

    paymentsTable.innerHTML = '';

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
            <td>KSh ${Number(payment.amount).toLocaleString()}</td>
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

function handlePendingPaymentActions() {
    const pendingPaymentsTable =
        document.querySelector('#pending-payments-list');

    if (!pendingPaymentsTable) return;

    pendingPaymentsTable.addEventListener('click', function(event) {
        const paymentId = event.target.dataset.paymentId;

        if (!paymentId) return;

        const payments = getPayments();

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

        savePayments(payments);

        renderPendingPayments();
        renderMpesaTransactions();
        renderTransactionSummary();
        renderContributions();
        updateContributionSummary();
        renderAdvancesSummary();
        renderAdvancesList();
        renderAdvanceRepayments();
        renderFinancialReports();
        renderMeetingFines();
        renderPaymentReconciliation();
    });
}

// --------------------------------------------------
// TRANSACTION HISTORY (leadership)
// --------------------------------------------------

function renderMpesaTransactions() {
    const transactionsTable =
        document.querySelector('#mpesa-transactions-list');

    if (!transactionsTable) return;

    const payments = getPayments();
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
            <td></td>
            <td>${payment.membershipNumber}</td>
            <td>${payment.reference}</td>
            <td>KSh ${Number(payment.amount).toLocaleString()}</td>
            <td>${payment.status}</td>
        `;

        row.querySelectorAll('td')[1].textContent =
            member ? member.fullName : 'Unknown Member';

        transactionsTable.appendChild(row);
    });
}

function renderTransactionSummary() {
    const totalElement = document.querySelector('#total-transactions');
    const verifiedElement = document.querySelector('#verified-payments');
    const pendingElement = document.querySelector('#pending-verification');

    if (!totalElement || !verifiedElement || !pendingElement) return;

    const payments = getPayments();

    totalElement.textContent = payments.length;

    verifiedElement.textContent = `KSh ${payments
        .filter(function(payment) {
            return payment.status === 'Verified';
        })
        .reduce(function(total, payment) {
            return total + Number(payment.amount);
        }, 0)
        .toLocaleString()}`;

    pendingElement.textContent = `KSh ${payments
        .filter(function(payment) {
            return payment.status === 'Pending';
        })
        .reduce(function(total, payment) {
            return total + Number(payment.amount);
        }, 0)
        .toLocaleString()}`;
}

// --------------------------------------------------
// PAYMENT FORM (works for BOTH member and leadership
// pages - the leadership page has a member selector)
// --------------------------------------------------

function handlePaymentForm() {
    const paymentForm = document.querySelector('#payment-form');

    if (!paymentForm) return;

    paymentForm.addEventListener('submit', function(event) {
        event.preventDefault();

        const message = document.querySelector('#payment-message');

        // Leadership records on behalf of a selected member;
        // a member records for themselves.
        let membershipNumber = null;

        const memberSelect = document.querySelector('#payment-member');

        if (memberSelect) {
            if (!memberSelect.value) {
                message.textContent = 'Please select a member.';
                return;
            }
            membershipNumber = memberSelect.value;
        } else {
            const currentMember = getCurrentMember();
            if (!currentMember) {
                message.textContent =
                    'You must be logged in to record a payment.';
                return;
            }
            membershipNumber = currentMember.membershipNumber;
        }

        const payment = {
            id: uid(),
            membershipNumber: membershipNumber,
            amount: Number(document.querySelector('#payment-amount').value),
            paymentDate: document.querySelector('#payment-date').value,
            reference: document.querySelector('#payment-reference')
                .value.trim().toUpperCase(),
            method: document.querySelector('#payment-method').value,
            status: 'Pending',
            recordedAt: new Date().toISOString()
        };

        const payments = getPayments();

        const referenceExists = payments.some(function(existingPayment) {
            return existingPayment.reference === payment.reference;
        });

        if (referenceExists) {
            message.textContent =
                'This transaction reference has already been recorded.';
            return;
        }

        payments.push(payment);

        savePayments(payments);

        renderPendingPayments();
        renderMpesaTransactions();
        renderTransactionSummary();
        renderMyPayments();

        message.textContent =
            'Payment recorded and awaiting verification.';

        paymentForm.reset();
    });
}

function populatePaymentMembers() {
    const paymentMember = document.querySelector('#payment-member');

    if (!paymentMember) return;

    paymentMember.innerHTML = '<option value="">Select Member</option>';

    getRegisteredMembers().forEach(function(member) {
        const option = document.createElement('option');

        option.value = member.membershipNumber;
        option.textContent =
            `${member.membershipNumber} - ${member.fullName}`;

        paymentMember.appendChild(option);
    });
}

// --------------------------------------------------
// MEMBER VIEWS (payments, contributions, summary)
// --------------------------------------------------

function renderMyPayments() {
    const paymentsTable = document.querySelector('#my-payments-list');

    if (!paymentsTable) return;

    const membershipNumber = getCurrentMembershipNumber();

    const myPayments = getPayments().filter(function(payment) {
        return payment.membershipNumber === membershipNumber;
    });

    paymentsTable.innerHTML = '';

    if (myPayments.length === 0) {
        paymentsTable.innerHTML = `
            <tr>
                <td colspan="6">You have not recorded any payments yet.</td>
            </tr>
        `;
        return;
    }

    myPayments.forEach(function(payment) {
        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${payment.paymentDate}</td>
            <td>${payment.reference}</td>
            <td>KSh ${Number(payment.amount).toLocaleString()}</td>
            <td>${payment.method}</td>
            <td>${payment.status}</td>
            <td></td>
        `;

        row.querySelectorAll('td')[5].textContent =
            payment.status === 'Verified'
                ? formatAllocationBreakdown(payment.id)
                : '--';

        paymentsTable.appendChild(row);
    });
}

function renderMemberContributions() {
    const tableBody = document.querySelector('#member-contributions-list');

    if (!tableBody) return;

    const membershipNumber = getCurrentMembershipNumber();

    const myContributions = getContributions().filter(function(contribution) {
        return contribution.membershipNumber === membershipNumber;
    });

    tableBody.innerHTML = '';

    if (myContributions.length === 0) {
        tableBody.innerHTML = `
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
            <td>KSh ${Number(contribution.amountDue).toLocaleString()}</td>
            <td>KSh ${Number(contribution.amountPaid).toLocaleString()}</td>
            <td>KSh ${Number(balance).toLocaleString()}</td>
            <td>KSh ${Number(contribution.fines || 0).toLocaleString()}</td>
            <td>KSh ${Number(contribution.finesPaid || 0).toLocaleString()}</td>
            <td>${status}</td>
        `;

        tableBody.appendChild(row);
    });
}

function renderMemberSummary() {
    const summaryElement = document.querySelector('#contributions-made');

    if (!summaryElement) return;

    const membershipNumber = getCurrentMembershipNumber();

    const myContributions = getContributions().filter(function(contribution) {
        return contribution.membershipNumber === membershipNumber;
    });

    const contributionsMade = myContributions.filter(function(contribution) {
        return contribution.amountPaid > 0;
    }).length;

    const totalContributions = myContributions.reduce(function(total, contribution) {
        return total + Number(contribution.amountPaid || 0);
    }, 0);

    const missedContributions = myContributions.filter(function(contribution) {
        return Number(contribution.balance) > 0;
    }).length;

    const memberCredits = JSON.parse(
        localStorage.getItem('memberCredits')
    ) || [];

    const availableCredit = memberCredits
        .filter(function(credit) {
            return credit.membershipNumber === membershipNumber;
        })
        .reduce(function(total, credit) {
            return total + Number(credit.amount || 0);
        }, 0);

    const outstandingFines = myContributions.reduce(function(total, contribution) {
        return total + (Number(contribution.fines || 0) -
            Number(contribution.finesPaid || 0));
    }, 0);

    const outstandingContributions = myContributions.reduce(function(total, contribution) {
        return total + Math.max(
            0,
            Number(contribution.amountDue) - Number(contribution.amountPaid)
        );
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

// --------------------------------------------------
// DASHBOARD CARDS
// --------------------------------------------------

function renderTotalMembers() {
    const totalMembersElement = document.querySelector('#total-members');

    if (!totalMembersElement) return;

    totalMembersElement.textContent = getRegisteredMembers().length;
}

function renderPendingApplications() {
    const applicationsElement =
        document.querySelector('#pending-applications');

    if (!applicationsElement) return;

    const pendingApplications = JSON.parse(
        localStorage.getItem('applications')
    ) || [];

    applicationsElement.textContent = pendingApplications.filter(function(application) {
        return application.status === 'Pending';
    }).length;
}

function renderMonthlyContributions() {
    const element = document.querySelector('#monthly-contributions');

    if (!element) return;

    const monthlyTotal =
        getRegisteredMembers().length * MONTHLY_CONTRIBUTION;

    element.textContent = `KSh ${monthlyTotal.toLocaleString()}`;
}

// --------------------------------------------------
// GROUP TRANSACTIONS + RESERVE
// --------------------------------------------------

function getGroupTransactions() {
    return JSON.parse(localStorage.getItem('groupTransactions')) || [];
}

function saveGroupTransactions(transactions) {
    localStorage.setItem(
        'groupTransactions',
        JSON.stringify(transactions)
    );
}

function handleGroupTransactionForm() {
    const form = document.querySelector('#group-transaction-form');

    if (!form) return;

    form.addEventListener('submit', function(event) {
        event.preventDefault();

        const transaction = {
            id: uid(),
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
        renderFinancialReports();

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
            <td></td>
            <td>${transaction.category}</td>
            <td>${transaction.type}</td>
            <td>KSh ${Number(transaction.amount).toLocaleString()}</td>
            <td>${transaction.recordedBy}</td>
        `;

        row.querySelectorAll('td')[1].textContent = transaction.description;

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

    const meetingFinesCollected = getMeetingFines().reduce(function(total, fine) {
        return total + Number(fine.amountPaid || 0);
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

    return contributionsCollected + finesCollected + meetingFinesCollected +
        otherIncome - dispatchesPaid - otherExpenses;
}

function renderGroupReserve() {
    const reserveElement = document.querySelector('#group-reserve');

    if (!reserveElement) return;

    reserveElement.textContent =
        `KSh ${calculateGroupReserve().toLocaleString()}`;
}

// --------------------------------------------------
// FINANCIAL REPORTS
// --------------------------------------------------

function renderFinancialReports() {
    const contributionsCollectedElement = document.querySelector(
        '#report-contributions-collected'
    );
    const advancesIssuedElement = document.querySelector(
        '#report-advances-issued'
    );
    const repaymentsElement = document.querySelector(
        '#report-advance-repayments'
    );
    const outstandingAdvancesElement = document.querySelector(
        '#report-outstanding-advances'
    );
    const finesCollectedElement = document.querySelector(
        '#report-fines-collected'
    );
    const outstandingFinesElement = document.querySelector(
        '#report-outstanding-fines'
    );
    const reserveElement = document.querySelector('#report-group-reserve');

    if (!contributionsCollectedElement) return;

    const contributions = getContributions();

    const contributionsCollected = contributions.reduce(function(total, c) {
        return total + Number(c.amountPaid || 0);
    }, 0);

    const lateFinesCollected = contributions.reduce(function(total, c) {
        return total + Number(c.finesPaid || 0);
    }, 0);

    const lateFinesCharged = contributions.reduce(function(total, c) {
        return total + Number(c.fines || 0);
    }, 0);

    const outstandingLateFines = contributions.reduce(function(total, c) {
        return total + Math.max(
            0,
            Number(c.fines || 0) - Number(c.finesPaid || 0)
        );
    }, 0);

    const meetingFines = getMeetingFines();

    const meetingFinesCollected = meetingFines.reduce(function(total, fine) {
        return total + Number(fine.amountPaid || 0);
    }, 0);

    const outstandingMeetingFines = meetingFines.reduce(function(total, fine) {
        return total + Math.max(
            0,
            Number(fine.amount || 0) - Number(fine.amountPaid || 0)
        );
    }, 0);

    const stats = getAdvanceStats();

    contributionsCollectedElement.textContent =
        `KSh ${contributionsCollected.toLocaleString()}`;

    advancesIssuedElement.textContent =
        `KSh ${stats.issued.toLocaleString()}`;

    repaymentsElement.textContent =
        `KSh ${stats.repaid.toLocaleString()}`;

    outstandingAdvancesElement.textContent =
        `KSh ${stats.outstanding.toLocaleString()}`;

    finesCollectedElement.textContent =
        `KSh ${(lateFinesCollected + meetingFinesCollected).toLocaleString()}`;

    outstandingFinesElement.textContent =
        `KSh ${(outstandingLateFines + outstandingMeetingFines).toLocaleString()}`;

    reserveElement.textContent =
        `KSh ${calculateGroupReserve().toLocaleString()}`;
}

// --------------------------------------------------
// CYCLES
// --------------------------------------------------

function getCycles() {
    return JSON.parse(localStorage.getItem('cycles')) || [];
}

function getActiveCycle() {
    return getCycles().find(function(cycle) {
        return cycle.status === 'Active';
    }) || null;
}

function saveCycles(cycles) {
    localStorage.setItem('cycles', JSON.stringify(cycles));
}

function createCycle(durationMonths) {
    const cycles = getCycles();

    if (cycles.some(function(cycle) { return cycle.status === 'Active'; })) {
        return false;
    }

    if (![2, 3, 4].includes(durationMonths)) {
        return false;
    }

    cycles.push({
        cycleNumber: cycles.length + 1,
        startDate: new Date().toISOString().split('T')[0],
        durationMonths: durationMonths,
        status: 'Active'
    });

    saveCycles(cycles);

    return cycles[cycles.length - 1];
}

function completeCycle(cycleNumber) {
    const cycles = getCycles();

    const activeCycle = cycles.find(function(cycle) {
        return cycle.cycleNumber === cycleNumber &&
            cycle.status === 'Active';
    });

    if (!activeCycle) {
        return false;
    }

    const cycleDispatches = getDispatches().filter(function(dispatch) {
        return dispatch.cycleNumber === cycleNumber;
    });

    if (cycleDispatches.length === 0) {
        return false;
    }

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
    return JSON.parse(localStorage.getItem('cycleParticipants')) || [];
}

function saveCycleParticipants(participants) {
    localStorage.setItem('cycleParticipants', JSON.stringify(participants));
}

function enrollMemberInCycle(member, cycleNumber, priorityCategory) {
    if (!member || !isEligibleForAdvance(member, cycleNumber)) {
        return false;
    }

    const cycle = getCycles().find(function(cycle) {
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

    const outstandingAdvance = getAdvances().find(function(advance) {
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

    participants.push({
        membershipNumber: member.membershipNumber,
        memberName: member.fullName,
        cycleNumber: cycleNumber,
        priorityCategory: priorityCategory,
        participationStatus: 'Enrolled',
        dispatchEligibility: dispatchEligibility,
        dispatchStatus: 'Pending',
        dateJoined: new Date().toISOString().split('T')[0]
    });

    saveCycleParticipants(participants);

    return true;
}

// --------------------------------------------------
// ANNOUNCEMENTS (rendering for both dashboards)
// --------------------------------------------------

function renderAnnouncements(selector) {
    const container = document.querySelector(selector);

    if (!container) return;

    const announcements = JSON.parse(
        localStorage.getItem('announcements')
    ) || [];

    container.innerHTML = '';

    if (announcements.length === 0) {
        container.innerHTML = '<p>No announcements yet.</p>';
        return;
    }

    announcements.slice().reverse().forEach(function(announcement) {
        const card = document.createElement('div');

        card.classList.add('announcement');

        const title = document.createElement('h4');
        title.textContent = announcement.title;

        const body = document.createElement('p');
        body.textContent = announcement.message;

        const meta = document.createElement('small');
        meta.textContent =
            `Posted: ${new Date(announcement.date).toLocaleDateString()}`;

        card.appendChild(title);
        card.appendChild(body);
        card.appendChild(meta);

        container.appendChild(card);
    });
}

// --------------------------------------------------
// MEMBER LEDGER (transaction history + account summary)
// --------------------------------------------------

function buildMemberLedger(membershipNumber) {
    const rows = [];

    // Credits: verified payments.
    getPayments()
        .filter(function(payment) {
            return payment.membershipNumber === membershipNumber &&
                payment.status === 'Verified';
        })
        .forEach(function(payment) {
            rows.push({
                date: payment.paymentDate,
                description: `Payment received via ${payment.method} (${payment.reference})`,
                type: 'Payment',
                amount: Number(payment.amount),
                debit: 0,
                credit: Number(payment.amount)
            });
        });

    // Debits: late payment fines charged.
    getContributions()
        .filter(function(contribution) {
            return contribution.membershipNumber === membershipNumber &&
                Number(contribution.fines) > 0;
        })
        .forEach(function(contribution) {
            rows.push({
                date: `${contribution.year}-${String(contribution.monthIndex + 1).padStart(2, '0')}-0${PAYMENT_DEADLINE + 1}`,
                description: `Late payment fine - ${contribution.month}`,
                type: 'Fine',
                amount: Number(contribution.fines),
                debit: Number(contribution.fines),
                credit: 0
            });
        });

    // Debits: meeting fines charged.
    getMeetingFines()
        .filter(function(fine) {
            return fine.membershipNumber === membershipNumber;
        })
        .forEach(function(fine) {
            rows.push({
                date: fine.date,
                description: `Meeting fine - ${fine.reason}`,
                type: 'Fine',
                amount: Number(fine.amount),
                debit: Number(fine.amount),
                credit: 0
            });
        });

    // Debits: dispatch advances received.
    getDispatches()
        .filter(function(dispatch) {
            return dispatch.membershipNumber === membershipNumber &&
                dispatch.status === 'Received';
        })
        .forEach(function(dispatch) {
            rows.push({
                date: dispatch.actualDateReceived,
                description: `Dispatch advance (Cycle ${dispatch.cycleNumber})`,
                type: 'Advance',
                amount: Number(dispatch.amount),
                debit: Number(dispatch.amount),
                credit: 0
            });
        });

    rows.sort(function(a, b) {
        return new Date(a.date) - new Date(b.date);
    });

    return rows;
}

function renderMemberLedger() {
    const tableBody = document.querySelector('#member-ledger-list');

    if (!tableBody) return;

    const membershipNumber = getCurrentMembershipNumber();

    if (!membershipNumber) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6">No transaction records found.</td>
            </tr>
        `;
        return;
    }

    const startDateValue = document.querySelector('#start-date')?.value;
    const endDateValue = document.querySelector('#end-date')?.value;

    let rows = buildMemberLedger(membershipNumber);

    if (startDateValue) {
        rows = rows.filter(function(row) {
            return new Date(row.date) >= new Date(startDateValue);
        });
    }

    if (endDateValue) {
        rows = rows.filter(function(row) {
            return new Date(row.date) <= new Date(endDateValue + 'T23:59:59');
        });
    }

    tableBody.innerHTML = '';

    if (rows.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6">No transactions in this period.</td>
            </tr>
        `;
    } else {
        rows.forEach(function(row) {
            const tr = document.createElement('tr');

            tr.innerHTML = `
                <td>${row.date}</td>
                <td></td>
                <td>${row.type}</td>
                <td>KSh ${Number(row.amount).toLocaleString()}</td>
                <td>${row.debit ? `KSh ${Number(row.debit).toLocaleString()}` : '--'}</td>
                <td>${row.credit ? `KSh ${Number(row.credit).toLocaleString()}` : '--'}</td>
            `;

            tr.querySelectorAll('td')[1].textContent = row.description;

            tableBody.appendChild(tr);
        });
    }

    // Account summary for the filtered period.
    const totalDebits = rows.reduce(function(total, row) {
        return total + row.debit;
    }, 0);

    const totalCredits = rows.reduce(function(total, row) {
        return total + row.credit;
    }, 0);

    const debitsElement = document.querySelector('#summary-total-debits');
    const creditsElement = document.querySelector('#summary-total-credits');
    const balanceElement = document.querySelector('#summary-outstanding-balance');

    if (debitsElement) {
        debitsElement.textContent = `KSh ${totalDebits.toLocaleString()}`;
    }

    if (creditsElement) {
        creditsElement.textContent = `KSh ${totalCredits.toLocaleString()}`;
    }

    if (balanceElement) {
        balanceElement.textContent =
            `KSh ${Math.max(0, totalDebits - totalCredits).toLocaleString()}`;
    }
}

function handleLedgerFilter() {
    const startInput = document.querySelector('#start-date');
    const endInput = document.querySelector('#end-date');

    if (!startInput || !endInput) return;

    function onChange() {
        renderMemberLedger();
    }

    startInput.addEventListener('change', onChange);
    endInput.addEventListener('change', onChange);
}

function handlePrintStatement() {
    const button = document.querySelector('#print-statement');

    if (!button) return;

    button.addEventListener('click', function() {
        window.print();
    });
}

// --------------------------------------------------
// MONTH FILTER EVENT
// --------------------------------------------------

const monthFilter = document.querySelector('#contribution-month');

if (monthFilter) {
    monthFilter.addEventListener('change', function() {
        renderContributions();
        updateContributionSummary();
    });
}

// --------------------------------------------------
// PAYMENT RECONCILIATION (leadership)
// Identity that must always hold:
//   Total Verified = Contributions + Late Fines + Advance Repayments
//                    + Meeting Fines + Member Credits + Unaccounted
// --------------------------------------------------

function renderPaymentReconciliation() {
    const tableBody = document.querySelector('#reconciliation-list');

    if (!tableBody) return;

    const members = getRegisteredMembers();

    const verifiedPayments = getPayments().filter(function(payment) {
        return payment.status === 'Verified';
    });

    const allocationRecords = getPaymentAllocations();

    const totals = {
        verified: 0,
        contributions: 0,
        lateFines: 0,
        advances: 0,
        meetingFines: 0,
        credits: 0,
        unaccounted: 0
    };

    tableBody.innerHTML = '';

    if (verifiedPayments.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6">No verified payments yet.</td>
            </tr>
        `;
    }

    verifiedPayments.forEach(function(payment) {
        const record = allocationRecords.find(function(item) {
            return item.paymentId === payment.id;
        });

        const allocated = record
            ? record.allocations.reduce(function(sum, allocation) {
                return sum + Number(allocation.amount);
            }, 0)
            : 0;

        const unaccounted = Number(payment.amount) - allocated;

        totals.verified += Number(payment.amount);
        totals.unaccounted += unaccounted;

        if (record) {
            record.allocations.forEach(function(allocation) {
                const amount = Number(allocation.amount);

                if (allocation.type === 'Contribution') {
                    totals.contributions += amount;
                } else if (allocation.type === 'Fine') {
                    totals.lateFines += amount;
                } else if (allocation.type === 'Advance Repayment') {
                    totals.advances += amount;
                } else if (allocation.type === 'Meeting Fine') {
                    totals.meetingFines += amount;
                } else if (allocation.type === 'Member Credit') {
                    totals.credits += amount;
                }
            });
        }

        const member = members.find(function(item) {
            return item.membershipNumber === payment.membershipNumber;
        });

        const row = document.createElement('tr');

        row.innerHTML = `
            <td>${payment.paymentDate}</td>
            <td></td>
            <td>${payment.reference}</td>
            <td>KSh ${Number(payment.amount).toLocaleString()}</td>
            <td></td>
            <td>${unaccounted > 0
                ? `KSh ${unaccounted.toLocaleString()}`
                : '--'}</td>
        `;

        row.querySelectorAll('td')[1].textContent =
            member ? member.fullName : 'Unknown Member';

        row.querySelectorAll('td')[4].textContent =
            formatAllocationBreakdown(payment.id);

        tableBody.appendChild(row);
    });

    // Summary cards.
    const setText = function(selector, value) {
        const element = document.querySelector(selector);
        if (element) {
            element.textContent = `KSh ${value.toLocaleString()}`;
        }
    };

    setText('#recon-total-verified', totals.verified);
    setText('#recon-to-contributions', totals.contributions);
    setText('#recon-to-late-fines', totals.lateFines);
    setText('#recon-to-advances', totals.advances);
    setText('#recon-to-meeting-fines', totals.meetingFines);
    setText('#recon-to-credits', totals.credits);
    setText('#recon-unaccounted', totals.unaccounted);
}

// --------------------------------------------------
// INITIALISATION
// --------------------------------------------------

// Create this month's contribution records for all members.
const today = new Date();

saveContributions(
    createMonthlyRecords(today.getFullYear(), today.getMonth())
);

// Apply any fines that have accrued since the last visit.
updateContributionFines();

// Then render everything.
populateContributionMonthFilter();
renderContributions();
updateContributionSummary();

populatePaymentMembers();
populateFineMembers();
handlePaymentForm();

renderMpesaTransactions();
renderTransactionSummary();
renderPendingPayments();
handlePendingPaymentActions();

renderMyPayments();
renderMemberContributions();
renderMemberSummary();

renderMemberDispatch();
renderMemberDispatchHistory();

renderMemberMeetingFines();
handleMeetingFineForm();
renderMeetingFines();
handleMeetingFineActions();

renderDispatches();
handleDispatchForm();
handleDispatchActions();
renderNextDispatch();
populateDispatchMembers();

renderAdvancesSummary();
renderAdvancesList();
renderAdvanceRepayments();

renderTotalMembers();
renderPendingApplications();
renderMonthlyContributions();

handleGroupTransactionForm();
renderGroupTransactions();

renderGroupReserve();
renderFinancialReports();
renderPaymentReconciliation();

renderMemberLedger();
handleLedgerFilter();
handlePrintStatement();

renderAnnouncements('#announcements-list');
renderAnnouncements('#announcements-list-leadership');