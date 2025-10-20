
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Bar, ComposedChart, ReferenceLine, Brush } from 'recharts';
import type { CalculationResult, AmortizationData } from './types';
import { calculateAmortization } from './services/calculatorService';

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
};

const formatPercent = (value: number) => {
    return `${value.toFixed(2)}%`;
}

// --- Reusable Icon Components ---

const InfoIcon: React.FC = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 inline-block text-slate-400" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
    </svg>
);


// --- UI Components ---

interface SliderInputProps {
  label: string;
  tooltip: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}

const SliderInput: React.FC<SliderInputProps> = React.memo(({ label, tooltip, value, min, max, step, unit, onChange }) => (
  <div className="space-y-2">
    <label className="block text-sm font-medium text-slate-700">
      {label}
      <span className="group relative ml-2">
        <InfoIcon />
        <span className="absolute bottom-full mb-2 w-64 hidden group-hover:block bg-slate-700 text-white text-xs rounded-lg py-2 px-3 z-10">
          {tooltip}
        </span>
      </span>
    </label>
    <div className="flex items-center space-x-4">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
      />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="w-32 px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-500 focus:border-brand-500 text-sm"
      />
       <span className="text-sm text-slate-500 w-10 text-right">{unit}</span>
    </div>
  </div>
));

interface RadioGroupProps<T extends string> {
    label: string;
    value: T;
    onChange: (value: T) => void;
    options: { value: T; label: string }[];
}

const RadioGroup = <T extends string>({ label, value, onChange, options }: RadioGroupProps<T>) => (
    <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">{label}</label>
        <div className="flex items-center space-x-2 bg-slate-100 p-1 rounded-md">
            {options.map(option => (
                <button
                    key={option.value}
                    type="button"
                    onClick={() => onChange(option.value)}
                    className={`w-full px-3 py-1 text-sm font-medium rounded-md transition-colors ${value === option.value ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-600 hover:bg-white/60'}`}
                >
                    {option.label}
                </button>
            ))}
        </div>
    </div>
);


const DRAW_MONTHS = 36;
const DRAW_PERIOD_MONTHS = 24;

interface DrawScheduleGridProps {
    schedule: number[];
    setSchedule: (schedule: number[]) => void;
    borrowLimit: number;
}

const DrawScheduleGrid: React.FC<DrawScheduleGridProps> = ({ schedule, setSchedule, borrowLimit }) => {
    
    const applyPreset = (pattern: 'seasonal' | 'inventory' | 'payroll' | 'adhoc') => {
        const newSchedule = Array(DRAW_MONTHS).fill(0);
        switch(pattern) {
            case 'inventory':
                newSchedule[0] = Math.min(50000, borrowLimit);
                break;
            case 'seasonal':
                // Summer peak
                newSchedule[4] = Math.min(15000, borrowLimit);
                newSchedule[5] = Math.min(25000, borrowLimit);
                newSchedule[6] = Math.min(15000, borrowLimit);
                // Holiday peak
                newSchedule[10] = Math.min(20000, borrowLimit);
                newSchedule[11] = Math.min(30000, borrowLimit);
                break;
            case 'payroll':
                for (let i = 0; i < DRAW_PERIOD_MONTHS; i++) {
                    if (i % 2 === 1) { // every other month to simulate bi-weekly
                       newSchedule[i] = Math.min(10000, borrowLimit);
                    }
                }
                break;
            case 'adhoc':
            default:
                // All zeros, already done
                break;
        }
        setSchedule(newSchedule);
    };

    const handleDrawChange = (index: number, value: string) => {
        const newAmount = parseInt(value, 10) || 0;
        const newSchedule = [...schedule];
        newSchedule[index] = newAmount;
        setSchedule(newSchedule);
    };

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-800 border-b pb-2 pt-4">Monthly Draw Schedule (First 24 Months)</h3>
            <div className="flex flex-wrap gap-2">
                <button onClick={() => applyPreset('adhoc')} className="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors">Ad-hoc</button>
                <button onClick={() => applyPreset('inventory')} className="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors">Upfront Inventory</button>
                <button onClick={() => applyPreset('seasonal')} className="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors">Seasonal Business</button>
                <button onClick={() => applyPreset('payroll')} className="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors">Payroll Bridge</button>
            </div>
            <div className="max-h-60 overflow-auto border border-slate-200 rounded-md p-2 bg-slate-50">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    {Array.from({ length: DRAW_MONTHS }).map((_, i) => (
                        <div key={i} className={`flex items-center space-x-2 p-1 rounded ${ i % 2 === 0 ? 'bg-white' : ''}`}>
                             <label className="w-16 text-slate-500">Month {i + 1}:</label>
                             <input 
                                type="number" 
                                value={schedule[i]}
                                onChange={(e) => handleDrawChange(i, e.target.value)}
                                className="w-full px-2 py-1 border border-slate-300 rounded-md focus:outline-none focus:ring-brand-500 focus:border-brand-500"
                                disabled={i >= DRAW_PERIOD_MONTHS}
                                placeholder="$"
                             />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

interface CalculatorFormProps {
    borrowLimit: number; setBorrowLimit: (v: number) => void;
    drawSchedule: number[]; setDrawSchedule: (v: number[]) => void;
    primeRate: number; setPrimeRate: (v: number) => void;
    margin: number; setMargin: (v: number) => void;
    repaymentTerm: number; setRepaymentTerm: (v: number) => void;
    originationFee: number; setOriginationFee: (v: number) => void;
    repaymentCadence: 'monthly' | 'weekly'; setRepaymentCadence: (v: 'monthly' | 'weekly') => void;
    paymentPolicy: 'interestOnly' | 'percentOfBalance'; setPaymentPolicy: (v: 'interestOnly' | 'percentOfBalance') => void;
    balancePaymentPercent: number; setBalancePaymentPercent: (v: number) => void;
    onCalculate: () => void;
    onReset: () => void;
}

const CalculatorForm: React.FC<CalculatorFormProps> = ({
    borrowLimit, setBorrowLimit, drawSchedule, setDrawSchedule, primeRate, setPrimeRate, margin, setMargin, repaymentTerm, setRepaymentTerm, originationFee, setOriginationFee, repaymentCadence, setRepaymentCadence, paymentPolicy, setPaymentPolicy, balancePaymentPercent, setBalancePaymentPercent, onCalculate, onReset
}) => {
    const totalAPR = useMemo(() => primeRate + margin, [primeRate, margin]);

    return (
        <div className="bg-white p-6 rounded-lg shadow-lg">
            <h1 className="text-3xl font-bold text-slate-800 mb-8 text-center">Business Line of Credit Calculator</h1>
            <div className="space-y-6">
                <h2 className="text-xl font-bold text-slate-800 border-b pb-2">Credit Line Details</h2>
                <SliderInput
                    label="Borrowing Limit"
                    tooltip="The maximum amount you can borrow under your line of credit."
                    value={borrowLimit}
                    onChange={setBorrowLimit}
                    min={10000}
                    max={500000}
                    step={1000}
                    unit="$"
                />
                
                <DrawScheduleGrid schedule={drawSchedule} setSchedule={setDrawSchedule} borrowLimit={borrowLimit}/>

                <h3 className="text-lg font-semibold text-slate-800 border-b pb-2 pt-4">Interest Rate</h3>
                 <SliderInput
                    label="Prime Rate"
                    tooltip="The underlying benchmark rate, often based on the Wall Street Journal Prime Rate."
                    value={primeRate}
                    onChange={setPrimeRate}
                    min={0}
                    max={15}
                    step={0.25}
                    unit="%"
                />
                 <SliderInput
                    label="Margin"
                    tooltip="The percentage points added to the prime rate to determine your total interest rate."
                    value={margin}
                    onChange={setMargin}
                    min={0}
                    max={15}
                    step={0.1}
                    unit="%"
                />
                <div className="bg-slate-100 p-3 rounded-md flex justify-between items-center text-sm">
                    <span className="font-medium text-slate-600">Total APR</span>
                    <span className="font-bold text-brand-700">{formatPercent(totalAPR)}</span>
                </div>

                <h3 className="text-lg font-semibold text-slate-800 border-b pb-2 pt-4">Fees & Terms</h3>
                <SliderInput
                    label="Origination Fee on Draws"
                    tooltip="An upfront fee charged by the lender for each draw, expressed as a percentage of the draw amount."
                    value={originationFee}
                    onChange={setOriginationFee}
                    min={0}
                    max={5}
                    step={0.1}
                    unit="%"
                />
                 <SliderInput
                    label="Repayment Term (Post-Draw)"
                    tooltip="The period over which the final balance will be paid back after the 24-month draw period ends."
                    value={repaymentTerm}
                    onChange={setRepaymentTerm}
                    min={1}
                    max={10}
                    step={1}
                    unit="Yrs"
                />

                <h3 className="text-lg font-semibold text-slate-800 border-b pb-2 pt-4">Repayment Strategy</h3>
                 <RadioGroup
                    label="Repayment Cadence"
                    value={repaymentCadence}
                    onChange={setRepaymentCadence}
                    options={[{ value: 'monthly', label: 'Monthly' }, { value: 'weekly', label: 'Weekly' }]}
                />
                 <RadioGroup
                    label="Payment Policy (During Draw Period)"
                    value={paymentPolicy}
                    onChange={setPaymentPolicy}
                    options={[{ value: 'interestOnly', label: 'Interest Only' }, { value: 'percentOfBalance', label: '% of Balance' }]}
                />
                {paymentPolicy === 'percentOfBalance' && (
                     <SliderInput
                        label="Payment % of Balance"
                        tooltip="The percentage of the outstanding balance to be paid each period. Must at least cover interest."
                        value={balancePaymentPercent}
                        onChange={setBalancePaymentPercent}
                        min={1}
                        max={3}
                        step={0.1}
                        unit="%"
                    />
                )}

            </div>
            <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-end space-x-4">
                <button
                    type="button"
                    onClick={onReset}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 transition-colors"
                >
                    Reset
                </button>
                <button
                    type="button"
                    onClick={onCalculate}
                    className="px-6 py-2 text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500 transition-colors"
                >
                    Calculate
                </button>
            </div>
        </div>
    );
};


interface ResultsDisplayProps {
    result: CalculationResult;
}

const ResultsDisplay: React.FC<ResultsDisplayProps> = ({ result }) => (
    <div className="bg-white p-6 rounded-lg shadow-lg">
        <h2 className="text-xl font-bold text-slate-800 border-b pb-2 mb-6">Payment Summary</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-6 text-center">
            <div>
                <p className="text-sm text-slate-500">Peak Balance</p>
                <p className="text-2xl font-bold text-brand-600">{formatCurrency(result.peakBalance)}</p>
            </div>
             <div>
                <p className="text-sm text-slate-500">Term Payment</p>
                <p className="text-2xl font-bold text-slate-700">{formatCurrency(result.principalAndInterestPayment)}</p>
                <p className="text-xs text-slate-500 mt-1">After draw period</p>
            </div>
             <div>
                <p className="text-sm text-slate-500">Effective APR</p>
                <p className="text-2xl font-bold text-slate-700">{formatPercent(result.effectiveAPR)}</p>
            </div>
            <div>
                <p className="text-sm text-slate-500">Total Interest Paid</p>
                <p className="text-2xl font-bold text-slate-700">{formatCurrency(result.totalInterest)}</p>
            </div>
            <div>
                <p className="text-sm text-slate-500">Total Fees Paid</p>
                <p className="text-2xl font-bold text-slate-700">{formatCurrency(result.totalFees)}</p>
            </div>
            <div>
                <p className="text-sm text-slate-500">Total Repayment</p>
                <p className="text-2xl font-bold text-slate-700">{formatCurrency(result.totalPayment)}</p>
            </div>
        </div>
    </div>
);


const CustomTooltip = ({ active, payload, label, cadence }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload as AmortizationData;
      const periodLabel = cadence === 'monthly' ? 'Month' : 'Week';
  
      return (
        <div className="p-3 bg-white border border-slate-300 rounded-lg shadow-lg text-sm z-50">
          <p className="font-bold text-slate-800 mb-2">{`${periodLabel} ${label}`}</p>
          <div className="space-y-1">
            <p className="text-slate-600 flex justify-between">
                <span className="font-medium mr-4">Balance:</span> 
                <span>{formatCurrency(data.remainingBalance)}</span>
            </p>
            <p className="text-slate-600 flex justify-between">
                <span className="font-medium mr-4">Principal Paid:</span>
                <span>{formatCurrency(data.principal)}</span>
            </p>
            <p className="text-slate-600 flex justify-between">
                <span className="font-medium mr-4">Interest Paid:</span>
                <span>{formatCurrency(data.interest)}</span>
            </p>
            {data.drawAmount > 0 && (
               <p className="text-sky-700 flex justify-between">
                   <span className="font-medium mr-4">Draw:</span>
                   <span>{formatCurrency(data.drawAmount)}</span>
                </p>
            )}
          </div>
        </div>
      );
    }
  
    return null;
  };

interface AmortizationChartProps {
    data: AmortizationData[];
    cadence: 'monthly' | 'weekly';
}

const AmortizationChart: React.FC<AmortizationChartProps> = ({ data, cadence }) => {
    const drawPeriodPeriods = cadence === 'monthly' ? 24 : 104;
    const periodLabel = cadence === 'monthly' ? 'Month' : 'Week';

    return (
        <div className="bg-white p-6 rounded-lg shadow-lg">
            <h2 className="text-xl font-bold text-slate-800 border-b pb-2 mb-4">Balance Over Time</h2>
            <div className="w-full h-96">
                <ResponsiveContainer>
                    <ComposedChart data={data} margin={{ top: 5, right: 20, left: 30, bottom: 25 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="period" label={{ value: periodLabel, position: 'insideBottom', offset: -15 }} />
                        <YAxis tickFormatter={(tick) => formatCurrency(tick)} />
                        <Tooltip content={<CustomTooltip cadence={cadence} />} cursor={{ strokeDasharray: '3 3' }} />
                        <Legend verticalAlign="top" wrapperStyle={{ paddingBottom: '20px' }}/>
                        <Bar dataKey="drawAmount" barSize={20} fill="#38bdf8" name="Draw" />
                        <Area type="monotone" dataKey="remainingBalance" stroke="#10b981" fill="#6ee7b7" name="Remaining Balance" />
                        <ReferenceLine x={drawPeriodPeriods} stroke="red" strokeDasharray="3 3" label={{ value: 'Draw Period Ends', position: 'insideTopLeft' }} />
                        <Brush dataKey="period" height={30} stroke="#0284c7" travellerWidth={20} />
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
};

interface AmortizationTableProps {
    data: AmortizationData[];
    cadence: 'monthly' | 'weekly';
}

const AmortizationTable: React.FC<AmortizationTableProps> = ({ data, cadence }) => {
    const [showAll, setShowAll] = useState(false);
    const displayedData = showAll ? data : data.slice(0, 12);
    const periodLabel = cadence === 'monthly' ? 'Month' : 'Week';
    const drawPeriodPeriods = cadence === 'monthly' ? 24 : 104;

    const handleExportCSV = useCallback(() => {
        if (!data || data.length === 0) return;

        const periodHeader = cadence === 'monthly' ? 'Month' : 'Week';
        const headers = [periodHeader, 'Draw', 'Payment', 'Principal', 'Interest', 'Balance'];
        
        const csvContent = [
            headers.join(','),
            ...data.map(row => [
                row.period,
                row.drawAmount.toFixed(2),
                row.payment.toFixed(2),
                row.principal.toFixed(2),
                row.interest.toFixed(2),
                row.remainingBalance.toFixed(2)
            ].join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", "amortization-schedule.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, [data, cadence]);
    
    return (
        <div className="bg-white p-6 rounded-lg shadow-lg">
            <div className="flex justify-between items-center border-b pb-2 mb-4">
                <h2 className="text-xl font-bold text-slate-800">Amortization Schedule</h2>
                <button
                    onClick={handleExportCSV}
                    className="px-3 py-1 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors flex items-center space-x-2"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    <span>Export CSV</span>
                </button>
            </div>
            <div className="max-h-96 overflow-auto">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50 sticky top-0">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">{periodLabel}</th>
                             <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Draw</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Payment</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Principal</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Interest</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Balance</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {displayedData.map((row) => (
                            <tr key={row.period} className={row.period <= drawPeriodPeriods ? 'bg-sky-50' : ''}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{row.period}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-sky-700">{formatCurrency(row.drawAmount)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-800">{formatCurrency(row.payment)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-800">{formatCurrency(row.principal)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-800">{formatCurrency(row.interest)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">{formatCurrency(row.remainingBalance)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {data.length > 12 && (
                 <div className="text-center mt-4">
                    <button onClick={() => setShowAll(!showAll)} className="text-brand-600 hover:text-brand-800 font-semibold text-sm">
                        {showAll ? 'Show Less' : `Show All ${data.length} ${periodLabel}s`}
                    </button>
                 </div>
            )}
        </div>
    );
};


// --- Main App Component ---

const defaultValues = {
  borrowLimit: 100000,
  drawSchedule: Array(36).fill(0),
  primeRate: 7.25,
  margin: 2.5,
  repaymentTerm: 5,
  originationFee: 1.0,
  repaymentCadence: 'monthly' as 'monthly' | 'weekly',
  paymentPolicy: 'interestOnly' as 'interestOnly' | 'percentOfBalance',
  balancePaymentPercent: 1.0,
};

export default function App() {
  const [borrowLimit, setBorrowLimit] = useState(defaultValues.borrowLimit);
  const [drawSchedule, setDrawSchedule] = useState<number[]>(defaultValues.drawSchedule);
  const [primeRate, setPrimeRate] = useState(defaultValues.primeRate);
  const [margin, setMargin] = useState(defaultValues.margin);
  const [repaymentTerm, setRepaymentTerm] = useState(defaultValues.repaymentTerm);
  const [originationFee, setOriginationFee] = useState(defaultValues.originationFee);
  const [repaymentCadence, setRepaymentCadence] = useState(defaultValues.repaymentCadence);
  const [paymentPolicy, setPaymentPolicy] = useState(defaultValues.paymentPolicy);
  const [balancePaymentPercent, setBalancePaymentPercent] = useState(defaultValues.balancePaymentPercent);
  
  const [result, setResult] = useState<CalculationResult | null>(null);

  const handleCalculate = useCallback(() => {
      const calculatedResult = calculateAmortization(
        drawSchedule,
        primeRate + margin, 
        repaymentTerm,
        originationFee,
        borrowLimit,
        repaymentCadence,
        paymentPolicy,
        balancePaymentPercent
      );
      setResult(calculatedResult);
  }, [drawSchedule, primeRate, margin, repaymentTerm, originationFee, borrowLimit, repaymentCadence, paymentPolicy, balancePaymentPercent]);

  const handleReset = useCallback(() => {
    setBorrowLimit(defaultValues.borrowLimit);
    setDrawSchedule(defaultValues.drawSchedule);
    setPrimeRate(defaultValues.primeRate);
    setMargin(defaultValues.margin);
    setRepaymentTerm(defaultValues.repaymentTerm);
    setOriginationFee(defaultValues.originationFee);
    setRepaymentCadence(defaultValues.repaymentCadence);
    setPaymentPolicy(defaultValues.paymentPolicy);
    setBalancePaymentPercent(defaultValues.balancePaymentPercent);
    setResult(null);
  }, []);
  
  // Auto-calculate on first load
  useEffect(() => {
    handleCalculate();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
        <main className="container mx-auto p-4 md:p-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 space-y-8">
                    <CalculatorForm 
                        borrowLimit={borrowLimit} setBorrowLimit={setBorrowLimit}
                        drawSchedule={drawSchedule} setDrawSchedule={setDrawSchedule}
                        primeRate={primeRate} setPrimeRate={setPrimeRate}
                        margin={margin} setMargin={setMargin}
                        repaymentTerm={repaymentTerm} setRepaymentTerm={setRepaymentTerm}
                        originationFee={originationFee} setOriginationFee={setOriginationFee}
                        repaymentCadence={repaymentCadence} setRepaymentCadence={setRepaymentCadence}
                        paymentPolicy={paymentPolicy} setPaymentPolicy={setPaymentPolicy}
                        balancePaymentPercent={balancePaymentPercent} setBalancePaymentPercent={setBalancePaymentPercent}
                        onCalculate={handleCalculate}
                        onReset={handleReset}
                    />
                </div>

                {result && result.schedule.length > 0 && (
                  <div className="lg:col-span-2 space-y-8">
                      <ResultsDisplay result={result} />
                      <AmortizationChart data={result.schedule} cadence={repaymentCadence}/>
                      <AmortizationTable data={result.schedule} cadence={repaymentCadence}/>
                  </div>
                )}
            </div>
        </main>
    </div>
  );
}
