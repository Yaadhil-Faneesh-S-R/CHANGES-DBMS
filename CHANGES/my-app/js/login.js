/* global showToast, isValidEmail, getUsers, saveCurrentUser */

document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
});

async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    
    // Validation
    if (!email || !password) {
        showToast('Please fill in all fields.', 'error');
        return;
    }
    
    if (!isValidEmail(email)) {
        showToast('Please enter a valid email address.', 'error');
        return;
    }
    
    try {
        // Try user login first
        const response = await apiCall('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
        
        // Save current user session
        saveCurrentUser(response.user);
        
        showToast('Login successful!');
        
        // Generate and show QR code
        try {
            const qrCodeData = await generateUserQRCode(response.user);
            if (qrCodeData) {
                showQRCodeModal(qrCodeData);
            }
        } catch (error) {
            console.error('Error generating QR code:', error);
        }
        
        // Redirect to user dashboard after a delay
        setTimeout(() => {
            window.location.href = 'user-dash.html';
        }, 2000);
        
    } catch (error) {
        // If user login fails, try admin login
        try {
            const response = await apiCall('/auth/login-admin', {
                method: 'POST',
                body: JSON.stringify({ email, password })
            });
            
            // Save current user session
            saveCurrentUser(response.user);
            
            showToast('Admin login successful!');
            
            // Generate and show QR code
            try {
                const qrCodeData = await generateUserQRCode(response.user);
                if (qrCodeData) {
                    showQRCodeModal(qrCodeData);
                }
            } catch (error) {
                console.error('Error generating QR code:', error);
            }
            
            // Redirect to admin dashboard after a delay
            setTimeout(() => {
                window.location.href = 'admin-dash.html';
            }, 2000);
            
        } catch (adminError) {
            showToast('Invalid credentials. Please try again.', 'error');
        }
    }
}