import React, { useState } from 'react';
import axios from 'axios';

const PaymentMethodPage = () => {
    const [formData, setFormData] = useState({
        email: '',
        phoneNumber: '',
        amount: '',
        paymentMethod: '' // 'esewa' or 'khalti'
    });

    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prevState => ({
            ...prevState,
            [name]: value
        }));
    };

    const handlePaymentMethodSelect = (method) => {
        setFormData(prevState => ({
            ...prevState,
            paymentMethod: method
        }));
    };

    const initiateKhaltiPayment = async () => {
        setIsProcessing(true);
        setError('');

        try {
            // In a real app, you would call your backend API which then calls Khalti
            // This is a frontend-only example for demonstration
            const payload = {
                amount: formData.amount * 100, // Khalti expects amount in paisa
                mobile: formData.phoneNumber,
                product_identity: 'product_id', // Replace with actual product ID
                product_name: 'Product Name', // Replace with actual product name
                product_url: window.location.href,
                email: formData.email
            };

            // Load Khalti Checkout script dynamically
            const script = document.createElement('script');
            script.src = 'https://khalti.s3.ap-south-1.amazonaws.com/KPG/dist/2020.12.17.0.0.0/khalti-checkout.iffe.js';
            script.onload = () => {
                const config = {
                    publicKey: 'test_public_key_YOUR_KEY', // Replace with your actual public key
                    productIdentity: payload.product_identity,
                    productName: payload.product_name,
                    productUrl: payload.product_url,
                    eventHandler: {
                        onSuccess(payload) {
                            console.log('Khalti payment success:', payload);
                            // Verify payment on your backend
                            verifyKhaltiPayment(payload);
                        },
                        onError(error) {
                            console.error('Khalti payment error:', error);
                            setError('Payment failed: ' + error.message);
                            setIsProcessing(false);
                        },
                        onClose() {
                            console.log('Widget closed');
                            setIsProcessing(false);
                        }
                    }
                };

                const checkout = new window.KhaltiCheckout(config);
                checkout.show({ amount: payload.amount });
            };
            document.body.appendChild(script);
        } catch (err) {
            console.error('Khalti payment error:', err);
            setError('Failed to initiate Khalti payment');
            setIsProcessing(false);
        }
    };

    const verifyKhaltiPayment = async (payload) => {
        try {
            // In a real app, you would call your backend to verify the payment
            const response = await axios.post('YOUR_BACKEND_API/verify-khalti', {
                token: payload.token,
                amount: payload.amount
            });

            console.log('Payment verified:', response.data);
            setIsProcessing(false);
            // Handle successful payment (redirect to success page, etc.)
        } catch (err) {
            console.error('Payment verification failed:', err);
            setError('Payment verification failed');
            setIsProcessing(false);
        }
    };

    const initiateEsewaPayment = async () => {
        setIsProcessing(true);
        setError('');

        try {
            // In a real app, you would call your backend API which then prepares eSewa payload
            const payload = {
                amt: formData.amount,
                psc: 0,
                pdc: 0,
                txAmt: 0,
                tAmt: formData.amount,
                pid: 'product_id_' + Date.now(), // Unique product ID
                scd: 'YOUR_MERCHANT_CODE', // Replace with your eSewa merchant code
                su: `${window.location.origin}/payment-success`, // Success URL
                fu: `${window.location.origin}/payment-failure` // Failure URL
            };

            // Create form dynamically for eSewa
            const form = document.createElement('form');
            form.method = 'POST';
            form.action = 'https://rc-epay.esewa.com.np/api/epay/main/v2/form'; // eSewa endpoint

            Object.keys(payload).forEach(key => {
                const hiddenField = document.createElement('input');
                hiddenField.type = 'hidden';
                hiddenField.name = key;
                hiddenField.value = payload[key];
                form.appendChild(hiddenField);
            });

            document.body.appendChild(form);
            form.submit();
        } catch (err) {
            console.error('eSewa payment error:', err);
            setError('Failed to initiate eSewa payment');
            setIsProcessing(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setError('');

        if (!formData.paymentMethod) {
            setError('Please select a payment method');
            return;
        }

        if (!formData.amount || isNaN(formData.amount) || formData.amount <= 0) {
            setError('Please enter a valid amount');
            return;
        }

        if (formData.paymentMethod === 'khalti') {
            initiateKhaltiPayment();
        } else if (formData.paymentMethod === 'esewa') {
            initiateEsewaPayment();
        }
    };

    return (
        <div className="min-h-screen bg-blue-800 flex justify-center items-center p-4">
            {/* Back Button */}
            <button className="absolute top-8 left-8 text-yellow-500">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                </svg>
            </button>

            {/* Payment Form Card */}
            <div className="w-full max-w-md bg-gray-900 rounded-3xl border-2 border-yellow-500 p-8">
                <h1 className="text-3xl font-bold text-yellow-500 text-center mb-8">Payment Method</h1>

                <form onSubmit={handleSubmit}>
                    <div className="space-y-6">
                        <div>
                            <input
                                type="email"
                                name="email"
                                placeholder="Enter Your Email"
                                value={formData.email}
                                onChange={handleChange}
                                className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                                required
                            />
                        </div>

                        <div>
                            <input
                                type="tel"
                                name="phoneNumber"
                                placeholder="Enter Your Phone Number"
                                value={formData.phoneNumber}
                                onChange={handleChange}
                                className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                                required
                            />
                        </div>

                        <div>
                            <input
                                type="number"
                                name="amount"
                                placeholder="Enter Amount (NPR)"
                                value={formData.amount}
                                onChange={handleChange}
                                className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-md text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
                                required
                            />
                        </div>

                        <div className="pt-4">
                            <p className="text-white text-center mb-4">Select Payment Method:</p>

                            <div className="flex flex-col space-y-4">
                                <button
                                    type="button"
                                    onClick={() => handlePaymentMethodSelect('khalti')}
                                    className={`flex items-center justify-center p-4 rounded-lg border-2 ${formData.paymentMethod === 'khalti' ? 'border-yellow-500 bg-gray-800' : 'border-gray-700'}`}
                                >
                                    <div className="bg-purple-700 text-white px-4 py-2 rounded mr-4">
                                        <div className="flex items-center">
                                            <span className="font-bold mr-2">K</span>
                                            <span>halti</span>
                                        </div>
                                    </div>
                                    <span className="text-white">Pay with Khalti</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handlePaymentMethodSelect('esewa')}
                                    className={`flex items-center justify-center p-4 rounded-lg border-2 ${formData.paymentMethod === 'esewa' ? 'border-yellow-500 bg-gray-800' : 'border-gray-700'}`}
                                >
                                    <div className="bg-green-600 text-white px-4 py-2 rounded mr-4">
                                        <div className="flex items-center">
                                            <span className="font-bold mr-2">e</span>
                                            <span>Sewa</span>
                                        </div>
                                    </div>
                                    <span className="text-white">Pay with eSewa</span>
                                </button>
                            </div>
                        </div>

                        {error && (
                            <div className="text-red-500 text-center">{error}</div>
                        )}

                        <button
                            type="submit"
                            disabled={isProcessing}
                            className="w-full bg-yellow-500 text-gray-900 py-3 px-4 rounded-md font-bold hover:bg-yellow-600 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2 disabled:opacity-50"
                        >
                            {isProcessing ? 'Processing...' : 'Proceed to Payment'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default PaymentMethodPage;