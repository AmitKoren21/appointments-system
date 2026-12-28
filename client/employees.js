// Which employees can be booked for a service, shared by the business form and the booking page

// The employees who give the service. employees: only active ones, each with service_ids.
function getServiceEmployees(employees, serviceId) {
  return employees.filter((e) => e.service_ids.includes(serviceId));
}

// The employee to choose automatically after a service is chosen: the only one who gives it.
// With several (or none) it returns '', so the user has to choose.
function getDefaultEmployeeId(employees, serviceId) {
  const options = getServiceEmployees(employees, serviceId);
  return options.length === 1 ? options[0].id : '';
}

export { getServiceEmployees, getDefaultEmployeeId };
