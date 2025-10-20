import type { CalculationResult, AmortizationData } from '../types';

const DRAW_PERIOD_YEARS = 2;

export const calculateAmortization = (
  drawSchedule: number[],
  annualRate: number,
  termInYears: number,
  originationFeePercent: number,
  borrowLimit: number,
  repaymentCadence: 'monthly' | 'weekly',
  paymentPolicy: 'interestOnly' | 'percentOfBalance',
  balancePaymentPercent: number
): CalculationResult => {
  if (annualRate < 0 || termInYears <= 0) {
    return {
      principalAndInterestPayment: 0,
      peakBalance: 0,
      totalInterest: 0,
      totalPayment: 0,
      totalFees: 0,
      effectiveAPR: 0,
      schedule: [],
    };
  }

  const periodsPerYear = repaymentCadence === 'monthly' ? 12 : 52;
  const periodicRate = annualRate / 100 / periodsPerYear;
  const drawPeriods = DRAW_PERIOD_YEARS * periodsPerYear;
  const periodsPerMonth = periodsPerYear / 12;

  const schedule: AmortizationData[] = [];
  let remainingBalance = 0;
  let totalInterest = 0;
  let totalDraws = 0;
  let totalFees = 0;
  let peakBalance = 0;

  // --- Draw Period ---
  for (let i = 1; i <= drawPeriods; i++) {
    let actualDraw = 0;
    
    // Distribute monthly draw to the first period of the month
    const currentMonthIndex = Math.floor((i - 1) / periodsPerMonth);
    if ((i - 1) % periodsPerMonth === 0 && currentMonthIndex < drawSchedule.length) {
        const requestedDraw = drawSchedule[currentMonthIndex] || 0;
        const availableCredit = borrowLimit - remainingBalance;
        actualDraw = Math.max(0, Math.min(requestedDraw, availableCredit));
    }

    const feeForThisDraw = actualDraw * (originationFeePercent / 100);
    totalFees += feeForThisDraw;
    
    remainingBalance += actualDraw;
    totalDraws += actualDraw;

    if (remainingBalance > peakBalance) {
      peakBalance = remainingBalance;
    }

    const interest = remainingBalance * periodicRate;
    totalInterest += interest;
    
    let payment = 0;
    let principalPaid = 0;

    if (paymentPolicy === 'percentOfBalance') {
        const percentBasedPayment = remainingBalance * (balancePaymentPercent / 100);
        payment = Math.max(interest, percentBasedPayment); // Payment must at least cover interest
        principalPaid = payment - interest;
    } else { // interestOnly
        payment = interest;
        principalPaid = 0;
    }
    
    // Ensure principal payment doesn't overpay the loan
    if (principalPaid > remainingBalance) {
        principalPaid = remainingBalance;
        payment = principalPaid + interest;
    }
    
    remainingBalance -= principalPaid;
    
    schedule.push({
      period: i,
      drawAmount: actualDraw,
      payment,
      interest,
      principal: principalPaid,
      remainingBalance,
    });
  }

  // --- Repayment Period ---
  const repaymentPrincipal = remainingBalance;
  let principalAndInterestPayment = 0;

  if (repaymentPrincipal > 0) {
      const remainingTermInPeriods = termInYears * periodsPerYear;
      principalAndInterestPayment =
        remainingTermInPeriods > 0 && periodicRate > 0
          ? (repaymentPrincipal * periodicRate * Math.pow(1 + periodicRate, remainingTermInPeriods)) /
            (Math.pow(1 + periodicRate, remainingTermInPeriods) - 1)
          : (remainingTermInPeriods > 0 ? repaymentPrincipal / remainingTermInPeriods : 0);
      
      for (let i = 1; i <= remainingTermInPeriods; i++) {
          const interest = remainingBalance * periodicRate;
          totalInterest += interest;
          
          let principalPaid = principalAndInterestPayment - interest;
          
          if (remainingBalance - principalPaid < 0) {
              principalPaid = remainingBalance;
          }

          remainingBalance -= principalPaid;
          
          schedule.push({
              period: drawPeriods + i,
              drawAmount: 0,
              payment: principalAndInterestPayment,
              interest,
              principal: principalPaid,
              remainingBalance: remainingBalance < 0 ? 0 : remainingBalance,
          });
      }
  }

  const totalPayment = totalDraws + totalInterest + totalFees;
  const totalLoanDurationYears = schedule.length / periodsPerYear;
  
  const effectiveAPR = totalDraws > 0 && totalLoanDurationYears > 0 
    ? ((totalInterest + totalFees) / totalDraws / totalLoanDurationYears) * 100 
    : 0;
  
  return { 
      principalAndInterestPayment,
      peakBalance,
      totalInterest, 
      totalPayment,
      totalFees,
      effectiveAPR,
      schedule 
    };
};
