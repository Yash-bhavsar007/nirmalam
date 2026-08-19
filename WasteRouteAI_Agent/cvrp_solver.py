import sys
from ortools.constraint_solver import routing_enums_pb2
from ortools.constraint_solver import pywrapcp
from geopy.distance import geodesic

def compute_distance_matrix(locations):
    """Calculates the distance in meters between every pair of coordinates."""
    matrix = []
    for from_node in locations:
        row = []
        for to_node in locations:
            if from_node == to_node:
                row.append(0)
            else:
                dist = int(geodesic(from_node, to_node).meters)
                row.append(dist)
        matrix.append(row)
    return matrix

def get_optimal_route(driver_loc, waste_locs, waste_weights=None, truck_capacity=1000):
    """
    Solves Capacitated Vehicle Routing Problem (CVRP) / Traveling Salesperson Problem (TSP)
    using Google OR-Tools.
    Returns: List of ordered coordinates [(lat, lng), ...] starting with driver_loc.
    """
    if not waste_locs:
        return [driver_loc]

    locations = [driver_loc] + waste_locs
    n = len(locations)
    
    if waste_weights is None or len(waste_weights) != len(waste_locs):
        int_weights = [10] * len(waste_locs)
    else:
        int_weights = [int(round(float(w))) for w in waste_weights]

    # 1. Compute Distance Matrix
    dist_matrix = compute_distance_matrix(locations)
    
    # 2. Try solving with Capacity Constraints first
    demands = [0] + int_weights
    int_capacity = int(round(float(truck_capacity or 1000)))
    effective_capacity = max(int_capacity, sum(int_weights) + 10)

    manager = pywrapcp.RoutingIndexManager(n, 1, 0)
    routing = pywrapcp.RoutingModel(manager)

    def distance_callback(from_index, to_index):
        from_node = manager.IndexToNode(from_index)
        to_node = manager.IndexToNode(to_index)
        return int(dist_matrix[from_node][to_node])

    transit_callback_index = routing.RegisterTransitCallback(distance_callback)
    routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)

    def demand_callback(from_index):
        from_node = manager.IndexToNode(from_index)
        return int(demands[from_node])

    demand_callback_index = routing.RegisterUnaryTransitCallback(demand_callback)
    routing.AddDimensionWithVehicleCapacity(
        demand_callback_index,
        0,  # null capacity slack
        [int(effective_capacity)],  # must be list of ints
        True,
        'Capacity'
    )

    search_parameters = pywrapcp.DefaultRoutingSearchParameters()
    search_parameters.first_solution_strategy = (
        routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    )

    solution = routing.SolveWithParameters(search_parameters)

    # If capacity constrained solver failed, fallback to unconstrained TSP
    if not solution:
        manager = pywrapcp.RoutingIndexManager(n, 1, 0)
        routing = pywrapcp.RoutingModel(manager)
        transit_idx = routing.RegisterTransitCallback(
            lambda f, t: int(dist_matrix[manager.IndexToNode(f)][manager.IndexToNode(t)])
        )
        routing.SetArcCostEvaluatorOfAllVehicles(transit_idx)
        solution = routing.SolveWithParameters(search_parameters)

    if solution:
        route_order = []
        index = routing.Start(0)
        while not routing.IsEnd(index):
            node_index = manager.IndexToNode(index)
            route_order.append(locations[node_index])
            index = solution.Value(routing.NextVar(index))
        return route_order
    else:
        # Nearest Neighbor baseline fallback
        unvisited = list(range(1, n))
        curr = 0
        order = [0]
        while unvisited:
            next_node = min(unvisited, key=lambda idx: dist_matrix[curr][idx])
            order.append(next_node)
            unvisited.remove(next_node)
            curr = next_node
        return [locations[i] for i in order]

def get_optimal_order_indices(driver_loc, waste_locs, waste_weights=None, truck_capacity=1000):
    """
    Returns ordered 0-based indices corresponding to waste_locs array.
    """
    if not waste_locs:
        return []

    locations = [driver_loc] + waste_locs
    ordered_coords = get_optimal_route(driver_loc, waste_locs, waste_weights, truck_capacity)
    
    # Match ordered coords back to original waste_locs index
    result_indices = []
    used = set()
    for coord in ordered_coords[1:]:
        for i, original_coord in enumerate(waste_locs):
            if i not in used and abs(coord[0] - original_coord[0]) < 1e-6 and abs(coord[1] - original_coord[1]) < 1e-6:
                result_indices.append(i)
                used.add(i)
                break
    return result_indices

if __name__ == "__main__":
    driver = (23.0225, 72.5714)
    waste = [(23.0300, 72.5800), (23.0400, 72.5900), (23.0500, 72.6000)]
    print("Ordered coords:", get_optimal_route(driver, waste, [20, 50, 40], 100))
    print("Ordered indices:", get_optimal_order_indices(driver, waste, [20, 50, 40], 100))