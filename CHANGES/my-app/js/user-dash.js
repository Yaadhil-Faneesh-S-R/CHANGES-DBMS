/* global checkAuth, getCurrentUser, getUsers, saveUsers, saveCurrentUser, generateId, showToast, bootstrap, getParkingSlots, saveParkingSlots, getBookings, saveBookings, getStatusBadge, formatCurrency, calculateHours, formatDate */

let currentBooking = null;

document.addEventListener('DOMContentLoaded', async function() {
    // Check authentication
    const currentUser = checkAuth('user');
    if (!currentUser) return;
    
    // Initialize dashboard
    initializeDashboard(currentUser);
    
    // Set up event listeners
    setupEventListeners();
    
    // Load data
    await loadUserVehicles();
    await loadAvailableSlots();
    await loadCurrentBooking();
});

function initializeDashboard(user) {
    document.getElementById('userName').textContent = user.name;
}

function setupEventListeners() {
    const addVehicleForm = document.getElementById('addVehicleForm');
    const bookSlotForm = document.getElementById('bookSlotForm');
    const startTimeInput = document.getElementById('startTime');
    const endTimeInput = document.getElementById('endTime');
    
    if (addVehicleForm) {
        addVehicleForm.addEventListener('submit', handleAddVehicle);
    }
    
    if (bookSlotForm) {
        bookSlotForm.addEventListener('submit', handleBookSlot);
    }
    
    if (startTimeInput && endTimeInput) {
        startTimeInput.addEventListener('change', updateBookingSummary);
        endTimeInput.addEventListener('change', updateBookingSummary);
    }
}

async function handleAddVehicle(e) {
    e.preventDefault();
    
    const formData = {
        plateNumber: document.getElementById('plateNumber').value.trim(),
        vehicleType: document.getElementById('vehicleType').value,
        vehicleColor: document.getElementById('vehicleColor').value
    };
    
    // Validation
    if (!validateVehicleForm(formData)) {
        return;
    }
    
    const currentUser = getCurrentUser();
    
    try {
        // Add vehicle via API
        await apiCall('/vehicles', {
            method: 'POST',
            body: JSON.stringify({
                user: currentUser.id,
                licensePlate: formData.plateNumber,
                type: formData.vehicleType,
                color: formData.vehicleColor
            })
        });
        
        showToast('Vehicle added successfully!');
        
        // Reset form and close modal
        document.getElementById('addVehicleForm').reset();
        const modal = bootstrap.Modal.getInstance(document.getElementById('addVehicleModal'));
        modal.hide();
        
        // Reload vehicles
        await loadUserVehicles();
        
    } catch (error) {
        showToast(error.message || 'Failed to add vehicle. Please try again.', 'error');
    }
}

async function loadUserVehicles() {
    const currentUser = getCurrentUser();
    const container = document.getElementById('vehiclesContainer');
    
    try {
        // Fetch vehicles from API
        const response = await apiCall(`/vehicles/${currentUser.id}`);
        const vehicles = response.map(vehicle => ({
            _id: vehicle._id,
            plateNumber: vehicle.licensePlate,
            type: vehicle.type,
            colour: vehicle.color,
            status: 'available'
        }));
        
        if (!vehicles || vehicles.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4">
                    <i class="fas fa-car fa-3x text-muted mb-3"></i>
                    <h6 class="text-muted mb-3">No vehicles added yet</h6>
                    <p class="text-muted small mb-3">Add your vehicles to start booking parking slots</p>
                    <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#addVehicleModal">
                        <i class="fas fa-plus me-2"></i>Add Your First Vehicle
                    </button>
                </div>
            `;
            return;
        }
        
        container.innerHTML = vehicles.map(vehicle => createVehicleCard(vehicle)).join('') + 
            `
            <div class="text-center mt-3">
                <button class="btn btn-outline-primary" data-bs-toggle="modal" data-bs-target="#addVehicleModal">
                    <i class="fas fa-plus me-2"></i>Add Another Vehicle
                </button>
            </div>
            `;
        
        // Update vehicle select in booking modal
        updateVehicleSelect(vehicles);
        
    } catch (error) {
        console.error('Error loading vehicles:', error);
        container.innerHTML = `
            <div class="text-center py-4">
                <i class="fas fa-exclamation-triangle fa-3x text-muted mb-3"></i>
                <h6 class="text-muted mb-3">Error loading vehicles</h6>
                <p class="text-muted small mb-3">Please try again later</p>
            </div>
        `;
    }
}

function createVehicleCard(vehicle) {
    return `
        <div class="card mb-3 vehicle-card">
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-start">
                    <div class="flex-grow-1">
                        <div class="d-flex align-items-center mb-2">
                            <i class="fas fa-car text-primary me-2"></i>
                            <h6 class="card-title mb-0">${vehicle.plateNumber}</h6>
                        </div>
                        <div class="row g-2 small">
                            <div class="col-6">
                                <strong>Type:</strong> ${vehicle.type}
                            </div>
                            <div class="col-6">
                                <strong>Color:</strong> ${vehicle.colour}
                            </div>
                            <div class="col-12">
                                <strong>Status:</strong> ${getStatusBadge(vehicle.status)}
                            </div>
                        </div>
                    </div>
                    <div class="ms-3">
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteVehicle('${vehicle._id}')" title="Delete Vehicle">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Global function for onclick handler in HTML
window.deleteVehicle = async function(vehicleId) {
    if (!confirm('Are you sure you want to delete this vehicle?')) {
        return;
    }
    
    try {
        // Delete vehicle via API
        await apiCall(`/vehicles/${vehicleId}`, {
            method: 'DELETE'
        });
        
        showToast('Vehicle deleted successfully!');
        await loadUserVehicles();
        
    } catch (error) {
        showToast(error.message || 'Failed to delete vehicle. Please try again.', 'error');
    }
}

async function loadAvailableSlots() {
    const container = document.getElementById('availableSlotsContainer');
    const noSlotsMessage = document.getElementById('noSlotsAvailable');
    
    try {
        const slots = await getParkingSlots();
        const availableSlots = slots.filter(slot => slot.status === 'available');
        
        if (availableSlots.length === 0) {
            container.innerHTML = '';
            noSlotsMessage.style.display = 'block';
            return;
        }
        
        noSlotsMessage.style.display = 'none';
        container.innerHTML = availableSlots.map(slot => createAvailableSlotCard(slot)).join('');
        
    } catch (error) {
        console.error('Error loading slots:', error);
        container.innerHTML = '';
        noSlotsMessage.style.display = 'block';
    }
}

function createAvailableSlotCard(slot) {
    return `
        <div class="col-md-6 col-lg-4">
            <div class="card slot-card available">
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-start mb-3">
                        <div>
                            <h5 class="card-title mb-1">${slot.name}</h5>
                            <p class="text-muted small mb-0">${slot.location}</p>
                        </div>
                        ${getStatusBadge(slot.status)}
                    </div>
                    
                    <div class="row g-2 small mb-3">
                        <div class="col-6">
                            <strong>Vehicle Type:</strong>
                        </div>
                        <div class="col-6">
                            ${slot.vehicleType}
                        </div>
                        <div class="col-6">
                            <strong>Price/Hour:</strong>
                        </div>
                        <div class="col-6">
                            ${formatCurrency(slot.pricePerHour)}
                        </div>
                    </div>
                    
                    <button class="btn btn-primary w-100" onclick="openBookingModal('${slot.id}')">
                        <i class="fas fa-calendar-plus me-2"></i>Book Slot
                    </button>
                </div>
            </div>
        </div>
    `;
}

// Global function for onclick handler in HTML
window.openBookingModal = function(slotId) {
    const slots = getParkingSlots();
    const slot = slots.find(s => s.id === slotId);
    
    if (!slot) {
        showToast('Slot not found.', 'error');
        return;
    }
    
    // Set slot info
    document.getElementById('selectedSlotId').value = slotId;
    document.getElementById('selectedSlotInfo').innerHTML = `
        <strong>${slot.name}</strong> - ${slot.location}<br>
        <small>${slot.vehicleType} | ${formatCurrency(slot.pricePerHour)}/hour</small>
    `;
    
    // Set default times (current time + 1 hour)
    const now = new Date();
    const startTime = new Date(now.getTime() + 60 * 60 * 1000); // +1 hour
    const endTime = new Date(startTime.getTime() + 60 * 60 * 1000); // +1 hour from start
    
    document.getElementById('startTime').value = startTime.toISOString().slice(0, 16);
    document.getElementById('endTime').value = endTime.toISOString().slice(0, 16);
    
    updateBookingSummary();
    
    const modal = new bootstrap.Modal(document.getElementById('bookSlotModal'));
    modal.show();
}

function updateVehicleSelect(vehicles = null) {
    const select = document.getElementById('selectedVehicle');
    
    if (!select) return;
    
    select.innerHTML = '<option value="">Choose your vehicle</option>';
    
    if (vehicles) {
        vehicles.forEach(vehicle => {
            if (vehicle.status === 'available') {
                select.innerHTML += `<option value="${vehicle._id}">${vehicle.plateNumber} (${vehicle.type})</option>`;
            }
        });
    }
}

function updateBookingSummary() {
    const slotId = document.getElementById('selectedSlotId').value;
    const startTime = document.getElementById('startTime').value;
    const endTime = document.getElementById('endTime').value;
    const summaryDiv = document.getElementById('bookingSummary');
    
    if (!slotId || !startTime || !endTime) {
        summaryDiv.innerHTML = '<p class="text-muted">Please fill in all details</p>';
        return;
    }
    
    const slots = getParkingSlots();
    const slot = slots.find(s => s.id === slotId);
    
    if (!slot) {
        summaryDiv.innerHTML = '<p class="text-danger">Slot not found</p>';
        return;
    }
    
    const hours = calculateHours(startTime, endTime);
    const totalAmount = hours * slot.pricePerHour;
    
    if (hours <= 0) {
        summaryDiv.innerHTML = '<p class="text-danger">End time must be after start time</p>';
        return;
    }
    
    summaryDiv.innerHTML = `
        <div class="row">
            <div class="col-6">Duration:</div>
            <div class="col-6">${hours} hour(s)</div>
            <div class="col-6">Rate:</div>
            <div class="col-6">${formatCurrency(slot.pricePerHour)}/hour</div>
            <div class="col-6"><strong>Total:</strong></div>
            <div class="col-6"><strong>${formatCurrency(totalAmount)}</strong></div>
        </div>
    `;
}

async function handleBookSlot(e) {
    e.preventDefault();
    
    const slotId = document.getElementById('selectedSlotId').value;
    const vehicleId = document.getElementById('selectedVehicle').value;
    const startTime = document.getElementById('startTime').value;
    const endTime = document.getElementById('endTime').value;
    
    // Validation
    if (!slotId || !vehicleId || !startTime || !endTime) {
        showToast('Please fill in all required fields.', 'error');
        return;
    }
    
    const hours = calculateHours(startTime, endTime);
    if (hours <= 0) {
        showToast('End time must be after start time.', 'error');
        return;
    }
    
    const currentUser = getCurrentUser();
    const slots = await getParkingSlots();
    const slot = slots.find(s => s.id === slotId);
    
    if (!slot || slot.status !== 'available') {
        showToast('Slot is no longer available.', 'error');
        return;
    }
    
    try {
        // Book slot via API
        const amount = hours * slot.pricePerHour;
        await apiCall('/bookings', {
            method: 'POST',
            body: JSON.stringify({
                userId: currentUser.id,
                vehicleId: vehicleId,
                slotId: slotId,
                amount: amount
            })
        });
        
        showToast('Slot booked successfully!');
        
        // Close modal and reload data
        const modal = bootstrap.Modal.getInstance(document.getElementById('bookSlotModal'));
        modal.hide();
        
        await loadAvailableSlots();
        await loadCurrentBooking();
        await loadUserVehicles();
        
    } catch (error) {
        showToast(error.message || 'Failed to book slot. Please try again.', 'error');
    }
}

async function loadCurrentBooking() {
    const currentUser = getCurrentUser();
    const container = document.getElementById('currentBooking');
    
    try {
        const bookings = await getBookings();
        const activeBooking = bookings.find(b => b.userId === currentUser.id && b.status === 'active');
        
        if (!activeBooking) {
            container.innerHTML = '<p class="text-muted">No active booking</p>';
            currentBooking = null;
            return;
        }
        
        currentBooking = activeBooking;
        const slots = await getParkingSlots();
        const slot = slots.find(s => s.id === activeBooking.slotId);
        
        // Get vehicle info from API
        const vehiclesResponse = await apiCall(`/vehicles/${currentUser.id}`);
        const vehicle = vehiclesResponse.find(v => v._id === activeBooking.vehicleId);
        
        container.innerHTML = `
            <div class="card">
                <div class="card-body">
                    <h6 class="card-title">${slot ? slot.name : 'Unknown Slot'}</h6>
                    <p class="text-muted small mb-2">${vehicle ? vehicle.licensePlate : 'Unknown Vehicle'}</p>
                    <p class="small mb-2">
                        <i class="fas fa-clock me-1"></i>
                        ${formatDate(activeBooking.startTime)} - ${formatDate(activeBooking.endTime)}
                    </p>
                    <p class="small mb-3">
                        <strong>Total: ${formatCurrency(activeBooking.totalAmount)}</strong>
                    </p>
                    <button class="btn btn-danger btn-sm w-100" onclick="endBooking()">
                        <i class="fas fa-stop me-2"></i>End Booking
                    </button>
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('Error loading current booking:', error);
        container.innerHTML = '<p class="text-muted">Error loading booking</p>';
    }
}

// Global function for onclick handler in HTML
window.showMyQRCode = async function() {
    const currentUser = getCurrentUser();
    if (!currentUser) {
        showToast('Please log in first', 'error');
        return;
    }
    
    try {
        const qrCodeData = await generateUserQRCode(currentUser);
        if (qrCodeData) {
            showQRCodeModal(qrCodeData);
        } else {
            showToast('Failed to generate QR code', 'error');
        }
    } catch (error) {
        console.error('Error generating QR code:', error);
        showToast('Error generating QR code', 'error');
    }
};

// Global function for onclick handler in HTML
window.endBooking = async function() {
    if (!currentBooking) return;
    
    if (!confirm('Are you sure you want to end this booking?')) {
        return;
    }
    
    try {
        // Cancel booking via API
        await apiCall(`/bookings/${currentBooking.id}/cancel`, {
            method: 'POST'
        });
        
        showToast('Booking ended successfully!');
        
        // Reload data
        await loadCurrentBooking();
        await loadAvailableSlots();
        await loadUserVehicles();
        
    } catch (error) {
        showToast(error.message || 'Failed to end booking. Please try again.', 'error');
    }
}

function showBill(booking, slot, vehicle) {
    const billContent = document.getElementById('billContent');
    const actualEndTime = new Date();
    const actualHours = calculateHours(booking.startTime, actualEndTime.toISOString());
    const actualAmount = actualHours * (slot ? slot.pricePerHour : 0);
    
    billContent.innerHTML = `
        <div class="text-center mb-4">
            <h4>Parking Bill</h4>
            <p class="text-muted">Thank you for using Smart Parking</p>
        </div>
        
        <div class="row g-3">
            <div class="col-6"><strong>Booking ID:</strong></div>
            <div class="col-6">${booking.id}</div>
            
            <div class="col-6"><strong>Slot:</strong></div>
            <div class="col-6">${slot ? slot.name : 'Unknown'}</div>
            
            <div class="col-6"><strong>Vehicle:</strong></div>
            <div class="col-6">${vehicle ? vehicle.plateNumber : 'Unknown'}</div>
            
            <div class="col-6"><strong>Start Time:</strong></div>
            <div class="col-6">${formatDate(booking.startTime)}</div>
            
            <div class="col-6"><strong>End Time:</strong></div>
            <div class="col-6">${formatDate(actualEndTime.toISOString())}</div>
            
            <div class="col-6"><strong>Duration:</strong></div>
            <div class="col-6">${actualHours} hour(s)</div>
            
            <div class="col-6"><strong>Rate:</strong></div>
            <div class="col-6">${slot ? formatCurrency(slot.pricePerHour) : '₹0'}/hour</div>
            
            <div class="col-12"><hr></div>
            
            <div class="col-6"><strong>Total Amount:</strong></div>
            <div class="col-6"><strong>${formatCurrency(actualAmount)}</strong></div>
        </div>
        
        <div class="text-center mt-4">
            <p class="text-muted small">Generated on ${formatDate(new Date().toISOString())}</p>
        </div>
    `;
    
    const modal = new bootstrap.Modal(document.getElementById('billModal'));
    modal.show();
}

function validateVehicleForm(data) {
    if (!data.plateNumber || !data.vehicleType || !data.vehicleColor) {
        showToast('Please fill in all required fields.', 'error');
        return false;
    }
    
    return true;
}