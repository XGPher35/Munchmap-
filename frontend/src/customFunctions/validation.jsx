export const signupValidation = (formData) => {
    const errors = {};
    const { username, email, password, confirmPassword } = formData;

    // Username validation
    if (!username || username.trim().length < 3) {
        errors.username = "Username must be at least 3 characters long.";
    } else if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        errors.username = "Username can only contain letters, numbers, and underscores.";
    }

    // Email validation
    if (!email || !/^[\w-.]+@([\w-]+\.)+[\w-]{2,4}$/.test(email)) {
        errors.email = "Please enter a valid email address.";
    }

    // Password validation
    if (!password || password.length < 6) {
        errors.password = "Password must be at least 6 characters long.";
    } else if (!/(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[@$!%*?&])/g.test(password)) {
        errors.password = "Password must include an uppercase letter, a lowercase letter, a number, and a special character.";
    }

    // Confirm Password validation
    if (password !== confirmPassword) {
        errors.confirmPassword = "Passwords do not match.";
    }

    // Final result
    const isValid = Object.keys(errors).length === 0;
    return { isValid, newErrors: errors };
};
